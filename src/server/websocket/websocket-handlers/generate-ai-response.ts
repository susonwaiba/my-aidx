import { prisma } from '@/api/lib/prisma'
import { readProjectAgentsMdSnippet } from '@/api/lib/load-project-agents-md'
import {
  systemPromptCodingAgent,
  systemPromptHelpfulAssistant,
} from '@/llm/prompts/system-prompts'
import { ProjectType } from '@/lib/project-type'
import { runChatCompletion } from '@/llm/chat-completion'
import type { ResolvedModelRecord } from '@/llm/services/model-resolver'
import { Chat, Message } from '@prisma/client'
import { WEBSOCKET_EVENTS } from '../websocket-events'
import type { WebSocketMessage } from '../websocket-types'
import {
  getOrCreateUserSession,
  clearUserGeneration,
} from '../websocket-sessions'
import type { WebSocketHandlerDeps } from '../websocket-handler-deps'

export async function generateAIResponse(
  deps: WebSocketHandlerDeps,
  {
    chat,
    model,
    config,
  }: {
    chat: Chat
    model: ResolvedModelRecord
    config?: Record<string, unknown>
  }
): Promise<void> {
  const userId = deps.getUserId()
  if (!userId) {
    throw new Error('User not authenticated for AI response generation')
  }

  try {
    const requestUserSession = getOrCreateUserSession(userId)
    const abortController = new AbortController()
    requestUserSession.generations[chat.id] = abortController

    let systemPrompt = systemPromptHelpfulAssistant

    if (chat.projectId) {
      const project = await prisma.project.findUnique({
        where: { id: chat.projectId },
        select: {
          systemPrompt: true,
          type: true,
          projectPath: true,
          enableFileAgentsMd: true,
        },
      })

      if (project?.type === ProjectType.DEFAULT) {
        systemPrompt =
          project.systemPrompt && project.systemPrompt.trim() !== ''
            ? project.systemPrompt
            : systemPromptHelpfulAssistant
      } else if (
        project &&
        project.systemPrompt &&
        project.systemPrompt.trim() !== ''
      ) {
        systemPrompt = project.systemPrompt
      } else if (project) {
        systemPrompt = project.projectPath
          ? `${systemPromptCodingAgent}
- Current working directory
${project.projectPath}
`
          : systemPromptCodingAgent
      }

      if (
        project?.type === ProjectType.LOCAL &&
        project.enableFileAgentsMd &&
        project.projectPath &&
        project.projectPath.trim() !== ''
      ) {
        const agentsMd = await readProjectAgentsMdSnippet(project.projectPath)
        if (agentsMd) {
          systemPrompt = `${systemPrompt}\n\n## AGENTS.md (repository agent instructions)\n\n\`\`\`markdown\n${agentsMd}\n\`\`\``
        }
      }
    }

    const session = getOrCreateUserSession(chat.userId)

    await runChatCompletion({
      chatId: chat.id,
      userId: chat.userId,
      projectId: chat.projectId,
      model,
      systemPrompt,
      abortSignal: abortController.signal,
      config,
      onCallbacks: (callbacks) => {
        callbacks.onStreamStart = (message: Message) => {
          session.generationStates[chat.id] = {
            chatId: chat.id,
            userId: chat.userId,
            messageId: message.id,
            message,
            chunks: [],
          }
          deps.send({
            type: WEBSOCKET_EVENTS.MESSAGE_STREAM_START,
            payload: message,
          })
        }

        callbacks.onStreamChunk = (chunk: WebSocketMessage) => {
          deps.pushGenerationChunk(session, chat.id, chunk)
        }

        callbacks.onStreamEnd = (chunk: WebSocketMessage) => {
          deps.pushGenerationChunk(session, chat.id, chunk)
        }

        callbacks.onToolMessage = (chunk: WebSocketMessage) => {
          deps.pushGenerationChunk(session, chat.id, chunk)
        }

        callbacks.onError = (message: string) => {
          deps.send({
            type: WEBSOCKET_EVENTS.ERROR,
            payload: { message },
          })
        }

        callbacks.onEnd = () => {
          deps.send({
            type: WEBSOCKET_EVENTS.END,
            payload: {},
          })
        }
      },
    })
  } catch (error: unknown) {
    console.error('AI generation error:', error)
    if (error instanceof Error && error.name !== 'AbortError') {
      deps.send({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'AI generation failed' },
      })
    }
  } finally {
    clearUserGeneration(chat.userId, chat.id)
    const updatedChat = await prisma.chat.update({
      where: { id: chat.id },
      data: { isGenerating: false },
    })
    deps.send({
      type: WEBSOCKET_EVENTS.UPDATE_CHAT,
      payload: updatedChat,
    })
  }
}
