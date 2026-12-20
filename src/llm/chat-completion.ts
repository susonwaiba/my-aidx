import { prisma } from '@/api/lib/prisma'
import { mapDbMessagesForLlm } from '@/llm/message-helper'
import { createCompletion, ProjectInfo } from '@/llm/completion'
import type { ResolvedModelRecord } from '@/llm/services/model-resolver'
import { Message } from '@prisma/client'
import { ProjectType } from '@/lib/project-type'
import { WEBSOCKET_EVENTS } from '@/server/websocket/websocket-events'
import type { WebSocketMessage } from '@/server/websocket/websocket-types'
import { runCodeHarnessCompletion } from '@/llm/code-harness'

export interface ChatCompletionCallbacks {
  onUserMessage: (message: Message) => void
  onStreamStart: (message: Message) => void
  onStreamChunk: (chunk: WebSocketMessage) => void
  onStreamEnd: (chunk: WebSocketMessage) => void
  onToolMessage: (chunk: WebSocketMessage) => void
  onError: (message: string) => void
  onEnd: () => void
  sendMessage: (message: WebSocketMessage) => void
}

export interface ChatCompletionProps {
  chatId: string
  userId: string
  projectId: string | null
  model: ResolvedModelRecord
  systemPrompt: string
  abortSignal: AbortSignal
  config?: Record<string, any>
  onCallbacks: (callbacks: ChatCompletionCallbacks) => void
}

const toolIdVsMessageId: Record<string, string> = {}

export async function runChatCompletion(props: ChatCompletionProps) {
  const {
    chatId,
    userId,
    projectId,
    model,
    systemPrompt,
    abortSignal,
    config,
    onCallbacks,
  } = props

  let emptyAiMessage: Message | null = null
  const modelCode = model.code

  const callbacks: ChatCompletionCallbacks = {
    onUserMessage: () => {},
    onStreamStart: () => {},
    onStreamChunk: () => {},
    onStreamEnd: () => {},
    onToolMessage: () => {},
    onError: () => {},
    onEnd: () => {},
    sendMessage: () => {},
  }

  onCallbacks(callbacks)

  let projectInfo: ProjectInfo | undefined

  if (projectId) {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { systemPrompt: true, type: true, projectPath: true },
    })

    if (project) {
      projectInfo = { type: project.type, projectPath: project.projectPath }
    }
  }

  const messages = await prisma.message.findMany({
    where: {
      chatId,
      deletedAt: null,
      // If project Type is CODE just pick last user message
      ...(projectInfo?.type === ProjectType.CODE ? { role: 'user' } : {}),
    },
    include: {
      MessageTool: true,
    },
    orderBy: {
      // If project Type is CODE just pick last user message
      createdAt: projectInfo?.type === ProjectType.CODE ? 'desc' : 'asc',
    },
    // If project Type is CODE just pick last user message
    ...(projectInfo?.type === ProjectType.CODE ? { take: 1 } : {}),
  })
  const formattedMessages = mapDbMessagesForLlm(messages)

  emptyAiMessage = await prisma.message.create({
    data: {
      userId,
      projectId,
      chatId,
      content: '',
      role: 'assistant',
      tokenUsage: 0,
      ...(projectInfo?.type === ProjectType.CODE
        ? { model: '' }
        : { model: modelCode }),
    },
  })

  callbacks.onStreamStart(emptyAiMessage)

  if (projectInfo?.type === ProjectType.CODE) {
    await runCodeHarnessCompletion({
      chatId,
      userId,
      projectId,
      emptyAiMessage,
      model: modelCode,
      config,
      abortSignal,
      callbacks: {
        onStreamStart: callbacks.onStreamStart,
        onStreamChunk: callbacks.onStreamChunk,
        onStreamEnd: callbacks.onStreamEnd,
        onToolMessage: callbacks.onToolMessage,
      },
      projectInfo,
      messages: formattedMessages,
      systemPrompt,
    })
  } else {
    await createCompletion({
      model: modelCode,
      provider: model.provider,
      features: model.features,
      contextLength: model.configuredContextLength,
      credentials: model.credentials,
      allowedTools: config?.allowedTools,
      enableTools: config?.enableTools,
      think: config?.think,
      systemPrompt,
      messages: formattedMessages,
      project: projectInfo,
      onMessage: async (val) => {
        if (val.id && emptyAiMessage?.responseJson !== null) {
          emptyAiMessage = await prisma.message.create({
            data: {
              userId,
              projectId,
              chatId,
              content: '',
              role: 'assistant',
              tokenUsage: 0,
              ...(projectInfo?.type === ProjectType.CODE
                ? { model: '' }
                : { model: modelCode }),
            },
          })
          callbacks.onStreamStart(emptyAiMessage)
        }

        const streamChunk: WebSocketMessage = {
          type: WEBSOCKET_EVENTS.MESSAGE_STREAM,
          payload: {
            id: emptyAiMessage?.id,
            responseJson: (val as any)._printableFields,
          },
        }
        callbacks.onStreamChunk(streamChunk)

        if (val.tool_calls) {
          for (const tool of val.tool_calls) {
            if (tool.id && emptyAiMessage?.id) {
              toolIdVsMessageId[tool.id] = emptyAiMessage.id
            }
          }
        }
      },
      onFinalMessage: async (val) => {
        const endChunk: WebSocketMessage = {
          type: WEBSOCKET_EVENTS.MESSAGE_STREAM_END,
          payload: {
            id: emptyAiMessage?.id,
            chatId,
            projectId,
            content: val.content.toString(),
            responseJson: (val as any)._printableFields,
          },
        }
        callbacks.onStreamEnd(endChunk)

        if (emptyAiMessage) {
          emptyAiMessage = await prisma.message.update({
            where: { id: emptyAiMessage.id },
            data: {
              content: val.content.toString(),
              responseJson: val._printableFields as any,
            },
          })
        }
      },
      onToolMessage: async (val) => {
        if (val.id) {
          let messageId: string | undefined
          let toolCallId: string | undefined

          if (val.id.startsWith('run-') && val.id.includes('-tool-')) {
            const previousId = val.id.split('-tool-')[1]
            if (previousId && toolIdVsMessageId[previousId]) {
              messageId = toolIdVsMessageId[previousId]
              toolCallId = previousId
            }
          } else if (val.id.startsWith('fallback-')) {
            if (toolIdVsMessageId[val.id]) {
              messageId = toolIdVsMessageId[val.id]
              toolCallId = val.id
            }
          }

          if (messageId && toolCallId && emptyAiMessage) {
            const newMessageTool = await prisma.messageTool.create({
              data: {
                chatId,
                messageId,
                toolCallId,
                responseJson: {
                  ...(val as any)._printableFields,
                  // ToolMessage.status is set by LangGraph ToolNode; _printableFields omits it.
                  status:
                    (val as { status?: string }).status ??
                    (val as { lc_kwargs?: { status?: string } }).lc_kwargs
                      ?.status,
                },
              },
            })
            const toolChunk: WebSocketMessage = {
              type: WEBSOCKET_EVENTS.TOOL_MESSAGE,
              payload: {
                id: messageId,
                MessageTool: [newMessageTool],
              },
            }
            callbacks.onToolMessage(toolChunk)
          }
        }
      },
      abortSignal,
    })
  }

  callbacks.onEnd()
}
