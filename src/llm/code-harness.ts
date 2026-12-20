import { prisma } from '@/api/lib/prisma'
import { WEBSOCKET_EVENTS } from '@/server/websocket/websocket-events'
import { CodeHarness } from '@/context/app'
import type { WebSocketMessage } from '@/server/websocket/websocket-types'
import { resolveHarnessMessageModel } from '@/lib/harness-message-model'
import { Message } from '@prisma/client'
import { ProjectInfo } from '@/llm/completion'
import type { LlmHiLikeResponse } from '@/llm/tools/claude-code-stream-json'
import { executeHarnessCommand } from '@/llm/tools/harness-terminal'
import { resolveHarnessCliModel } from '@/llm/services/harness-model'
import { BaseMessage, BaseMessageLike } from '@langchain/core/messages'

function llmHiLikeToResponseJson(
  seg: LlmHiLikeResponse
): Record<string, unknown> {
  return {
    id: seg.id,
    name: seg.name,
    content: seg.content,
    tool_calls: seg.tool_calls,
    usage_metadata: seg.usage_metadata,
    additional_kwargs: seg.additional_kwargs,
    tool_call_chunks: seg.tool_call_chunks,
    invalid_tool_calls: seg.invalid_tool_calls,
    response_metadata: seg.response_metadata,
  }
}

export interface CodeHarnessCallbacks {
  onStreamStart: (message: Message) => void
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
  // The UI sends a Model row id; the CLI needs the model name it knows.
  const harnessModel = await resolveHarnessCliModel(
    codeHarness,
    config?.codeHarnessModel as string | undefined
  )
  const messageModelConfig = { ...config, codeHarnessModel: harnessModel }

  const existingChat = await prisma.chat.findUnique({
    where: { id: chatId },
    select: { harnessSessionId: true, harnessForkParentSessionId: true },
  })
  const forkParentSessionId =
    existingChat?.harnessForkParentSessionId || undefined
  const storedSessionId = existingChat?.harnessSessionId || undefined
  const resumeSessionId = forkParentSessionId ?? storedSessionId
  const forkSession = Boolean(forkParentSessionId)

  const activeRef = { message: emptyAiMessage }

  const lastMessage = messages[messages.length - 1] as BaseMessage
  const userMessage = lastMessage.content.toString()

  console.log('[CODE HARNESS] Running harness:', codeHarness)
  console.log('[CODE HARNESS] User message:', userMessage)
  console.log('[CODE HARNESS] Project path:', projectPath)
  console.log('[CODE HARNESS] Resume session ID:', resumeSessionId)
  console.log(
    '[CODE HARNESS] Fork session (Claude --fork-session):',
    forkSession
  )

  let streamedAssistant = ''
  let streamedReasoning = ''
  let capturedSessionId = resumeSessionId

  const harnessResult = await executeHarnessCommand({
    command: userMessage,
    projectPath,
    harnessType: codeHarness,
    abortSignal,
    existingSessionId: resumeSessionId,
    forkSession,
    harnessModel,
    harnessThinkingEffort: config?.codeHarnessThinkingEffort as
      | string
      | undefined,
    callbacks: {
      onChunk: (content: string) => {
        console.log('[CODE HARNESS] Chunk:', content.slice(0, 100))
        streamedAssistant += content
        // Client `mergeMessageResponseJson` concatenates each chunk; send deltas only (not full text).
        callbacks.onStreamChunk({
          type: 'message_stream',
          payload: {
            id: activeRef.message.id,
            responseJson: { content },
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
            id: activeRef.message.id,
            responseJson: {
              additional_kwargs: { reasoning_content: thinking },
            },
          },
        })
      },
      onToolCallsUpdated: (toolCalls) => {
        callbacks.onStreamChunk({
          type: 'message_stream',
          payload: {
            id: activeRef.message.id,
            responseJson: {
              tool_calls: toolCalls.map((tc) => ({
                id: tc.id,
                name: tc.name,
                args: tc.args,
              })),
            },
          },
        })
      },
      onAssistantSegmentBoundary: async ({ endedSegment }) => {
        const contentForDb =
          streamedAssistant.trim().length > 0
            ? streamedAssistant
            : endedSegment.content
        const responseJson = llmHiLikeToResponseJson(endedSegment)
        responseJson.content = contentForDb
        const segmentModel = resolveHarnessMessageModel(
          endedSegment,
          messageModelConfig,
          model
        )
        await prisma.message.update({
          where: { id: activeRef.message.id },
          data: {
            content: contentForDb,
            responseJson: responseJson as object,
            model: segmentModel,
          },
        })
        callbacks.onStreamEnd({
          type: WEBSOCKET_EVENTS.MESSAGE_STREAM_END,
          payload: {
            id: activeRef.message.id,
            chatId,
            projectId,
            content: contentForDb,
            responseJson,
            model: segmentModel,
          },
        })
        const nextMessage = await prisma.message.create({
          data: {
            userId,
            projectId,
            chatId,
            content: '',
            role: 'assistant',
            model,
            tokenUsage: 0,
          },
        })
        activeRef.message = nextMessage
        streamedAssistant = ''
        streamedReasoning = ''
        callbacks.onStreamStart(nextMessage)
      },
      onToolResult: async ({ toolUseId, content, isError }) => {
        const status = isError ? 'error' : 'success'
        const responseJson = { content, status }
        const existing = await prisma.messageTool.findFirst({
          where: {
            messageId: activeRef.message.id,
            toolCallId: toolUseId,
            deletedAt: null,
          },
        })
        const row = existing
          ? await prisma.messageTool.update({
              where: { id: existing.id },
              data: { responseJson },
            })
          : await prisma.messageTool.create({
              data: {
                chatId,
                messageId: activeRef.message.id,
                toolCallId: toolUseId,
                responseJson,
              },
            })
        callbacks.onToolMessage({
          type: WEBSOCKET_EVENTS.TOOL_MESSAGE,
          payload: {
            id: activeRef.message.id,
            MessageTool: [row],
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

  await prisma.chat.update({
    where: { id: chatId },
    data: {
      codeHarness,
      harnessSessionId: sessionForChat,
      harnessForkParentSessionId: null,
    },
  })

  const responseJsonForStore: Record<string, unknown> =
    harnessResult.llmResponse
      ? llmHiLikeToResponseJson(harnessResult.llmResponse)
      : ({ content: harnessResult.content } as Record<string, unknown>)

  const finalContentForDb =
    streamedAssistant.trim().length > 0
      ? streamedAssistant
      : (harnessResult.llmResponse?.content ?? harnessResult.content)

  if (harnessResult.llmResponse) {
    responseJsonForStore.content = finalContentForDb
  }

  const effectiveModel = resolveHarnessMessageModel(
    harnessResult.llmResponse,
    messageModelConfig,
    model
  )

  const endChunk: WebSocketMessage = {
    type: WEBSOCKET_EVENTS.MESSAGE_STREAM_END,
    payload: {
      id: activeRef.message.id,
      chatId,
      projectId,
      content: finalContentForDb,
      responseJson: responseJsonForStore,
      model: effectiveModel,
    },
  }
  callbacks.onStreamEnd(endChunk)

  await prisma.message.update({
    where: { id: activeRef.message.id },
    data: {
      content: finalContentForDb,
      responseJson: responseJsonForStore as object,
      model: effectiveModel,
    },
  })
}
