import { prisma } from '@/api/lib/prisma'
import { calculateTokenUsage } from '@/llm/token-helper'
import { coerceCodeHarnessId } from '@/lib/code-harness-session'
import { ProjectType } from '@/lib/project-type'
import { resolveModelRecord } from '@/llm/services/model-resolver'
import { Chat } from '@prisma/client'
import { WEBSOCKET_EVENTS } from '../websocket-events'
import type {
  ChatMessage,
  CancelMessage,
  RegenerateMessagePayload,
} from '../websocket-types'
import { getUserSession, clearUserGeneration } from '../websocket-sessions'
import type { WebSocketHandlerDeps } from '../websocket-handler-deps'
import { sendAuthRequired, sendUnknownModel } from './ws-errors'
import { generateAIResponse } from './generate-ai-response'

const DEFAULT_CODE_HARNESS_ID = 'claude'

async function resolveCodeHarnessForNewChat(
  userId: string,
  projectId: string | undefined,
  config: Record<string, unknown> | undefined
): Promise<string | undefined> {
  const fromConfig = coerceCodeHarnessId(config?.codeHarness)
  if (fromConfig) {
    return fromConfig
  }
  if (!projectId) {
    return undefined
  }
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
    select: { type: true },
  })
  if (project?.type === ProjectType.CODE) {
    return DEFAULT_CODE_HARNESS_ID
  }
  return undefined
}

export async function handleChatMessage(
  deps: WebSocketHandlerDeps,
  payload: ChatMessage
): Promise<void> {
  const userId = deps.getUserId()
  if (!userId) {
    sendAuthRequired(deps)
    return
  }

  try {
    const { message, model, chatId, projectId, config } = payload

    const resolvedModel = await resolveModelRecord(model)
    if (!resolvedModel) {
      sendUnknownModel(deps)
      return
    }
    const modelCode = resolvedModel.code

    let chat: Chat | null = chatId
      ? await prisma.chat.findUnique({
          where: { id: chatId, userId },
        })
      : null

    if (chatId && !chat) {
      deps.send({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Chat not found' },
      })
      return
    }

    if (!chat) {
      const title = message.split(' ').slice(0, 5).join(' ') + '...'
      const codeHarness = await resolveCodeHarnessForNewChat(
        userId,
        projectId,
        config
      )
      chat = await prisma.chat.create({
        data: {
          userId,
          title: title,
          projectId: projectId ? projectId : null,
          isGenerating: true,
          ...(codeHarness ? { codeHarness } : {}),
        },
      })
    }

    if (!chatId) {
      deps.send({
        type: WEBSOCKET_EVENTS.NEW_CHAT_START,
        payload: chat,
      })
    } else {
      chat = await prisma.chat.update({
        where: { id: chat.id },
        data: { isGenerating: true },
      })
      deps.send({
        type: WEBSOCKET_EVENTS.UPDATE_CHAT,
        payload: chat,
      })
    }

    const userTokenUsage = calculateTokenUsage(message)
    const userMessage = await prisma.message.create({
      data: {
        userId: chat.userId,
        projectId: chat.projectId,
        chatId: chat.id,
        content: message,
        role: 'user',
        model: modelCode,
        tokenUsage: userTokenUsage,
      },
    })

    deps.send({
      type: WEBSOCKET_EVENTS.USER_MESSAGE,
      payload: userMessage,
    })

    await generateAIResponse(deps, { chat, model: resolvedModel, config })
  } catch (error) {
    console.error('Chat message error:', error)
    deps.send({
      type: WEBSOCKET_EVENTS.ERROR,
      payload: { message: 'Internal server error' },
    })
  }
}

export async function handleRegenerateMessage(
  deps: WebSocketHandlerDeps,
  payload: RegenerateMessagePayload
): Promise<void> {
  const userId = deps.getUserId()
  if (!userId) {
    sendAuthRequired(deps)
    return
  }

  try {
    const { model, chatId, messageId, config } = payload

    const resolvedModel = await resolveModelRecord(model)
    if (!resolvedModel) {
      sendUnknownModel(deps)
      return
    }

    let chat: Chat | null = chatId
      ? await prisma.chat.findUnique({
          where: { id: chatId, userId },
        })
      : null

    if (!chat) {
      deps.send({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Chat not found' },
      })
      return
    }

    chat = await prisma.chat.update({
      where: { id: chat.id },
      data: { isGenerating: true },
    })
    deps.send({
      type: WEBSOCKET_EVENTS.UPDATE_CHAT,
      payload: chat,
    })

    const targetMessage = await prisma.message.findFirst({
      where: {
        id: messageId,
        chatId,
      },
    })

    if (!targetMessage) {
      deps.send({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Message not found' },
      })
      return
    }

    await prisma.message.updateMany({
      where: {
        chatId: chat.id,
        createdAt: {
          gte: targetMessage.createdAt,
        },
      },
      data: {
        deletedAt: new Date(),
      },
    })

    await generateAIResponse(deps, {
      chat,
      model: resolvedModel,
      config,
    })
  } catch (error) {
    console.error('Chat message error:', error)
    deps.send({
      type: WEBSOCKET_EVENTS.ERROR,
      payload: { message: 'Internal server error' },
    })
  }
}

export async function handleCancelGeneration(
  deps: WebSocketHandlerDeps,
  payload: CancelMessage
): Promise<void> {
  const { chatId } = payload

  if (!chatId) {
    deps.send({
      type: WEBSOCKET_EVENTS.ERROR,
      payload: { message: 'ChatId required' },
    })
    return
  }

  const userId = deps.getUserId()
  if (!userId) {
    sendAuthRequired(deps)
    return
  }

  const session = getUserSession(userId)
  const abortController = session?.generations[chatId]

  if (!abortController) {
    deps.send({
      type: WEBSOCKET_EVENTS.ERROR,
      payload: { message: 'Chat not found' },
    })
    return
  }

  abortController.abort()
  clearUserGeneration(userId, chatId)

  deps.send({
    type: WEBSOCKET_EVENTS.CANCELLED,
    payload: { chatId },
  })
}
