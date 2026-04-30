import { prisma } from '@/api/lib/prisma'
import { WEBSOCKET_EVENTS } from '../websocket-events'
import type {
  EditMessagePayload,
  ForkChatPayload,
  LikeMessagePayload,
  EditChatTitlePayload,
  DeleteChatPayload,
} from '../websocket-types'
import type { WebSocketHandlerDeps } from '../websocket-handler-deps'
import { sendAuthRequired } from './ws-errors'

export async function handleEditMessage(
  deps: WebSocketHandlerDeps,
  payload: EditMessagePayload
): Promise<void> {
  const userId = deps.getUserId()
  if (!userId) {
    sendAuthRequired(deps)
    return
  }

  try {
    const { chatId, messageId, content } = payload

    const message = await prisma.message.findFirst({
      where: { id: messageId, chatId, userId, deletedAt: null },
      include: { MessageTool: true },
    })

    if (!message) {
      deps.send({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Message not found' },
      })
      return
    }

    const updateData: Record<string, unknown> = { content }

    if (message.role === 'assistant' && message.responseJson) {
      const responseJson = {
        ...(message.responseJson as Record<string, unknown>),
        content,
      }
      updateData.responseJson = responseJson
    }

    const updatedMessage = await prisma.message.update({
      where: { id: messageId },
      data: updateData,
      include: { MessageTool: true },
    })

    deps.send({
      type: WEBSOCKET_EVENTS.MESSAGE_EDITED,
      payload: updatedMessage,
    })
  } catch (error) {
    console.error('Edit message error:', error)
    deps.send({
      type: WEBSOCKET_EVENTS.ERROR,
      payload: { message: 'Failed to edit message' },
    })
  }
}

export async function handleForkChat(
  deps: WebSocketHandlerDeps,
  payload: ForkChatPayload
): Promise<void> {
  const userId = deps.getUserId()
  if (!userId) {
    sendAuthRequired(deps)
    return
  }

  try {
    const { chatId, messageId } = payload

    const sourceChat = await prisma.chat.findUnique({
      where: { id: chatId, userId },
    })

    if (!sourceChat) {
      deps.send({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Chat not found' },
      })
      return
    }

    const targetMessage = await prisma.message.findFirst({
      where: { id: messageId, chatId, deletedAt: null },
    })

    if (!targetMessage) {
      deps.send({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Message not found' },
      })
      return
    }

    const messagesToCopy = await prisma.message.findMany({
      where: {
        chatId,
        deletedAt: null,
        createdAt: { lte: targetMessage.createdAt },
      },
      include: { MessageTool: true },
      orderBy: { createdAt: 'asc' },
    })

    const parentHarness = sourceChat.codeHarness ?? 'claude'
    const harnessForkParentSessionId =
      parentHarness === 'claude' && sourceChat.harnessSessionId
        ? sourceChat.harnessSessionId
        : null

    const forkedChat = await prisma.chat.create({
      data: {
        userId,
        title: `Fork: ${sourceChat.title}`,
        projectId: sourceChat.projectId,
        parentChatId: sourceChat.id,
        forkMessageId: messageId,
        isGenerating: false,
        codeHarness: sourceChat.codeHarness,
        harnessForkParentSessionId,
      },
    })

    for (const msg of messagesToCopy) {
      const newMessage = await prisma.message.create({
        data: {
          userId: msg.userId,
          projectId: msg.projectId,
          chatId: forkedChat.id,
          content: msg.content,
          reasoning: msg.reasoning,
          role: msg.role,
          model: msg.model,
          responseJson: msg.responseJson ?? undefined,
          rawResponseJson: msg.rawResponseJson,
          rawToolCallJson: msg.rawToolCallJson,
          toolCallJson: msg.toolCallJson ?? undefined,
          tokenUsage: msg.tokenUsage,
          like: 0,
        },
      })

      if (msg.MessageTool?.length) {
        for (const tool of msg.MessageTool) {
          await prisma.messageTool.create({
            data: {
              chatId: forkedChat.id,
              messageId: newMessage.id,
              toolCallId: tool.toolCallId,
              responseJson: tool.responseJson ?? undefined,
            },
          })
        }
      }
    }

    deps.send({
      type: WEBSOCKET_EVENTS.FORK_CHAT_CREATED,
      payload: forkedChat,
    })
  } catch (error) {
    console.error('Fork chat error:', error)
    deps.send({
      type: WEBSOCKET_EVENTS.ERROR,
      payload: { message: 'Failed to fork chat' },
    })
  }
}

export async function handleLikeMessage(
  deps: WebSocketHandlerDeps,
  payload: LikeMessagePayload
): Promise<void> {
  const userId = deps.getUserId()
  if (!userId) {
    sendAuthRequired(deps)
    return
  }

  const { chatId, messageId, value } = payload

  const message = await prisma.message.findFirst({
    where: {
      id: messageId,
      chatId,
      userId,
      deletedAt: null,
    },
  })

  if (!message) {
    deps.send({
      type: WEBSOCKET_EVENTS.ERROR,
      payload: { message: 'Message not found' },
    })
    return
  }

  await prisma.message.update({
    where: {
      id: messageId,
      chatId,
    },
    data: {
      like: value,
    },
  })

  deps.send({
    type: WEBSOCKET_EVENTS.MESSAGE_LIKE_UPDATED,
    payload: {
      messageId,
      likeValue: value,
      message:
        value === 0
          ? 'Like removed'
          : value > 0
            ? 'Message liked'
            : 'Message disliked',
    },
  })
}

export async function handleEditChatTitle(
  deps: WebSocketHandlerDeps,
  payload: EditChatTitlePayload
): Promise<void> {
  const userId = deps.getUserId()
  if (!userId) {
    sendAuthRequired(deps)
    return
  }

  try {
    const { chatId, title } = payload

    const chat = await prisma.chat.findUnique({
      where: { id: chatId, userId },
    })

    if (!chat) {
      deps.send({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Chat not found' },
      })
      return
    }

    const updatedChat = await prisma.chat.update({
      where: { id: chatId },
      data: { title },
    })

    deps.send({
      type: WEBSOCKET_EVENTS.CHAT_TITLE_UPDATED,
      payload: {
        chatId: updatedChat.id,
        title: updatedChat.title,
      },
    })
  } catch (error) {
    console.error('Edit chat title error:', error)
    deps.send({
      type: WEBSOCKET_EVENTS.ERROR,
      payload: { message: 'Failed to edit chat title' },
    })
  }
}

export async function handleDeleteChat(
  deps: WebSocketHandlerDeps,
  payload: DeleteChatPayload
): Promise<void> {
  const userId = deps.getUserId()
  if (!userId) {
    sendAuthRequired(deps)
    return
  }

  try {
    const { chatId } = payload

    const chat = await prisma.chat.findUnique({
      where: { id: chatId, userId },
    })

    if (!chat) {
      deps.send({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Chat not found' },
      })
      return
    }

    await prisma.chat.update({
      where: { id: chatId },
      data: { deletedAt: new Date() },
    })

    deps.send({
      type: WEBSOCKET_EVENTS.CHAT_DELETED,
      payload: { chatId },
    })
  } catch (error) {
    console.error('Delete chat error:', error)
    deps.send({
      type: WEBSOCKET_EVENTS.ERROR,
      payload: { message: 'Failed to delete chat' },
    })
  }
}
