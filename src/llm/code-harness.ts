import { db } from '@/api/lib/db'
import { CodeHarness } from '@/context/chat-session'
import type { WebSocketMessage } from '@/api/lib/websocket/websocket-types'
import { Message } from '@generated/prisma'
import { ProjectInfo } from '@/llm/completion'
import { executeHarnessCommand } from '@/llm/tools/harness-terminal'
import { BaseMessage, BaseMessageLike } from '@langchain/core/messages'

export interface CodeHarnessCallbacks {
  onStreamChunk: (chunk: WebSocketMessage) => void
  onStreamEnd: (chunk: WebSocketMessage) => void
  onToolMessage: (chunk: WebSocketMessage) => void
  onSessionId?: (sessionId: string) => void
}

export async function runCodeHarnessCompletion({
  chatId,
  userId,
  projectId,
  emptyAiMessage,
  model,
  config,
  abortSignal,
  callbacks,
  projectInfo,
  messages,
  systemPrompt,
}: {
  chatId: string
  userId: string
  projectId: string | null
  emptyAiMessage: Message
  model: string
  config?: Record<string, any>
  abortSignal: AbortSignal
  callbacks: CodeHarnessCallbacks
  projectInfo?: ProjectInfo
  messages: Array<BaseMessage | BaseMessageLike>
  systemPrompt: string
}) {
  if (
    !projectInfo?.projectPath ||
    projectInfo?.projectPath === '' ||
    projectInfo?.projectPath === ' '
  ) {
    throw new Error('Project path not found.')
  }

  const codeHarness = (config?.codeHarness as CodeHarness) || CodeHarness.CLAUDE
  const projectPath = projectInfo?.projectPath

  const existingChat = await db.chat.findUnique({
    where: { id: chatId },
    select: { harnessSessionId: true },
  })
  const existingSessionId = existingChat?.harnessSessionId || undefined

  callbacks.onStreamChunk({
    type: 'message_stream',
    payload: {
      id: emptyAiMessage.id,
      responseJson: {
        content: `Running ${codeHarness} harness in ${projectPath}${existingSessionId ? ` (resuming session)` : ''}...\n\n`,
      },
    },
  })

  const lastMessage = messages[messages.length - 1] as BaseMessage
  const userMessage = lastMessage.content.toString()

  console.log('[CODE HARNESS] Running harness:', codeHarness)
  console.log('[CODE HARNESS] User message:', userMessage)
  console.log('[CODE HARNESS] Project path:', projectPath)
  console.log('[CODE HARNESS] Existing session ID:', existingSessionId)

  let streamedAssistant = ''
  let streamedReasoning = ''
  let capturedSessionId = existingSessionId

  const harnessResult = await executeHarnessCommand({
    command: userMessage,
    projectPath,
    harnessType: codeHarness,
    abortSignal,
    existingSessionId,
    callbacks: {
      onChunk: (content: string) => {
        console.log('[CODE HARNESS] Chunk:', content.slice(0, 100))
        streamedAssistant += content
        callbacks.onStreamChunk({
          type: 'message_stream',
          payload: {
            id: emptyAiMessage.id,
            responseJson: { content: streamedAssistant },
          },
        })
      },
      onThinking: (thinking: string) => {
        console.log('[CODE HARNESS] Thinking:', thinking.slice(0, 100))
        streamedReasoning =
          streamedReasoning.length > 0
            ? `${streamedReasoning}\n${thinking}`
            : thinking
        callbacks.onStreamChunk({
          type: 'message_stream',
          payload: {
            id: emptyAiMessage.id,
            responseJson: {
              additional_kwargs: { reasoning_content: streamedReasoning },
            },
          },
        })
      },
      onToolUse: (toolUse) => {
        console.log('[CODE HARNESS] Tool use:', toolUse)
        callbacks.onToolMessage({
          type: 'message_stream',
          payload: {
            id: emptyAiMessage.id,
            responseJson: {
              toolUse: {
                name: toolUse.name,
                input: toolUse.input,
                status: toolUse.status,
              },
            },
          },
        })
      },
      onComplete: (result) => {
        console.log('[CODE HARNESS] Complete:', {
          contentLength: result.content.length,
          exitCode: result.exitCode,
        })
      },
      onSessionId: (sessionId: string) => {
        console.log('[CODE HARNESS] Session ID:', sessionId)
        capturedSessionId = sessionId
        callbacks.onSessionId?.(sessionId)
      },
    },
  })

  const sessionForChat = harnessResult.sessionId ?? capturedSessionId

  await db.chat.update({
    where: { id: chatId },
    data: {
      codeHarness,
      harnessSessionId: sessionForChat,
    },
  })

  const responseJsonForStore =
    harnessResult.llmResponse ??
    ({ content: harnessResult.content } as Record<string, unknown>)

  const endChunk: WebSocketMessage = {
    type: 'message_stream_end',
    payload: {
      id: emptyAiMessage.id,
      chatId,
      projectId,
      responseJson: responseJsonForStore,
    },
  }
  callbacks.onStreamEnd(endChunk)

  if (emptyAiMessage) {
    await db.message.update({
      where: { id: emptyAiMessage.id },
      data: {
        content: harnessResult.content,
        responseJson: responseJsonForStore as any,
      },
    })
  }
}
