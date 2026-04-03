import { db } from '@/api/lib/db'
import { getCurrentUser } from '@/api/lib/auth'
import { calculateTokenUsage } from '@/api/lib/llm/token-helper'
import {
  systemPromptCodingAgent,
  systemPromptHelpfulAssistant,
} from '@/api/lib/llm/prompts/system-prompts'
import { LLM_CONFIGS, LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { env } from '@/env'
import { getRecentChats } from '@/api/services/chat.services'
import { getChatMessages } from '@/api/services/message.services'
import { getProject } from '@/api/services/project.services'
import { setupDockerContainerForProject } from '@/api/lib/docker'
import { runChatCompletion } from '@/llm/chat-completion'
import { Chat, Message, MessageTool } from '@generated/prisma'
import { ProjectType } from '@/lib/project-type'
import { WebsocketData } from '@/types/websocket'
import { WEBSOCKET_EVENTS } from './websocket-events'
import type {
  WebSocketMessage,
  ChatMessage,
  CancelMessage,
  FetchProjectPayload,
  FetchRecentChatsPayload,
  FetchChatMessagesPayload,
} from './websocket-types'
import {
  getOrCreateUserSession,
  getUserSession,
  isSessionEmpty,
  setUserConnection,
  removeUserConnection,
  getActiveGenerationState,
  clearUserGeneration,
  type ActiveGenerationState,
} from './websocket-sessions'
import { mergeMessageWithData } from '@/lib/chat-helper'

export class WebSocketManager {
  private ws: Bun.ServerWebSocket<WebsocketData>
  private userId: string | null = null

  constructor(ws: Bun.ServerWebSocket<WebsocketData>) {
    this.ws = ws
    this.setupEventHandlers()
  }

  get userIdValue(): string | null {
    return this.userId
  }

  private setupEventHandlers() {
    this.sendMessage({
      type: WEBSOCKET_EVENTS.CONNECTED,
      payload: { message: 'Connected to chat server' },
    })
  }

  public async handleIncomingMessage(message: unknown) {
    try {
      const data: WebSocketMessage =
        typeof message === 'string' ? JSON.parse(message) : message

      if (!this.userId && this.ws.data.token) {
        await this.handleAuthentication({ token: this.ws.data.token })
        if (this.userId) {
          await this.handleMessage(data)
        }
      } else if (!this.userId) {
        this.sendMessage({
          type: WEBSOCKET_EVENTS.ERROR,
          payload: {
            message: 'Not authenticated. Please provide a valid token.',
          },
        })
      } else {
        await this.handleMessage(data)
      }
    } catch (error) {
      console.error('Error parsing WebSocket message:', error)
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Invalid message format' },
      })
    }
  }

  private async handleMessage(data: WebSocketMessage) {
    switch (data.type) {
      case WEBSOCKET_EVENTS.FETCH_PROJECT: {
        await this.handleFetchProject(data.payload as FetchProjectPayload)
        break
      }
      case WEBSOCKET_EVENTS.FETCH_RECENT_CHATS: {
        await this.handleFetchRecentChats(
          data.payload as FetchRecentChatsPayload
        )
        break
      }
      case WEBSOCKET_EVENTS.FETCH_CHAT_MESSAGES: {
        await this.handleFetchChatMessages(
          data.payload as FetchChatMessagesPayload
        )
        break
      }
      case WEBSOCKET_EVENTS.CHAT_MESSAGE: {
        await this.handleChatMessage(data.payload as ChatMessage)
        break
      }
      case WEBSOCKET_EVENTS.CANCEL_GENERATION: {
        await this.handleCancelGeneration(data.payload as CancelMessage)
        break
      }
      case WEBSOCKET_EVENTS.REGENERATE_MESSAGE: {
        await this.handleRegenerateMessage(data.payload)
        break
      }
      case WEBSOCKET_EVENTS.FORK_CHAT: {
        await this.handleForkChat(data.payload)
        break
      }
      case WEBSOCKET_EVENTS.EDIT_MESSAGE: {
        await this.handleEditMessage(data.payload)
        break
      }
      case WEBSOCKET_EVENTS.LIKE_MESSAGE: {
        await this.handleLikeMessage(data.payload)
        break
      }
      default:
        this.sendMessage({
          type: WEBSOCKET_EVENTS.ERROR,
          payload: { message: 'Unknown message type' },
        })
    }
  }

  private async handleFetchProject(payload: { id: string }) {
    if (!payload.id) return

    const project = await getProject({ id: payload.id })

    this.sendMessage({
      type: WEBSOCKET_EVENTS.PROJECT,
      payload: project,
    })

    if (this.userId && project?.type === ProjectType.DOCKER_CONTAINER_NEXTJS) {
      setupDockerContainerForProject({
        userId: this.userId,
        projectId: payload.id,
        onMessage: async (message) => {
          this.sendMessage({
            type: WEBSOCKET_EVENTS.TOAST_NOTIFICATION,
            payload: message,
          })
        },
      })
    }
  }

  private async handleFetchRecentChats(payload: { projectId?: string }) {
    if (payload.projectId) {
      await this.handleFetchProject({ id: payload.projectId })
    }

    const chats = await getRecentChats(payload)
    this.sendMessage({
      type: WEBSOCKET_EVENTS.RECENT_CHATS,
      payload: chats,
    })
  }

  private async handleFetchChatMessages(payload: { chatId: string }) {
    if (!payload.chatId) {
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'ChatId not found' },
      })
      return
    }

    this.replayActiveGenerationsForUser(payload.chatId)

    const messages = await getChatMessages(payload)
    this.sendMessage({
      type: WEBSOCKET_EVENTS.CHAT_MESSAGES,
      payload: messages,
    })
  }

  private async handleAuthentication(payload: { token: string }) {
    try {
      if (!payload.token) {
        throw new Error('No token provided')
      }

      const mockRequest = {
        headers: new Headers({
          Cookie: `${env.APP_KEY}_session_token=${payload.token}`,
        }),
      } as Request

      const user = await getCurrentUser(mockRequest)
      this.userId = user.id

      const session = getOrCreateUserSession(user.id)
      session.connection = this.ws

      this.sendMessage({
        type: WEBSOCKET_EVENTS.AUTHENTICATED,
        payload: { userId: user.id },
      })
    } catch (error) {
      console.error('WebSocket authentication error:', error)
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: {
          message:
            'Authentication failed: ' +
            (error instanceof Error ? error.message : 'Unknown error'),
        },
      })
    }
  }

  private replayActiveGenerationsForUser(chatId: string) {
    if (!this.userId) return

    const state = getActiveGenerationState(this.userId, chatId)
    if (!state) return

    let mergedMessage: unknown = {
      ...state.message,
      MessageTool:
        (state.message as unknown as Record<string, unknown>)['MessageTool'] ??
        [],
    }

    for (const chunk of state.chunks) {
      mergedMessage = mergeMessageWithData(
        mergedMessage as Message & { MessageTool?: MessageTool[] },
        chunk.payload as Record<string, unknown>
      )
    }

    this.sendMessage({
      type: WEBSOCKET_EVENTS.MESSAGE_STREAM_START,
      payload: mergedMessage,
    })
  }

  private async handleChatMessage(payload: ChatMessage) {
    if (!this.userId) {
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: {
          message: 'Not authenticated. Please provide a valid token.',
        },
      })
      return
    }

    try {
      const {
        message,
        model = LLM_DEFAULT_MODEL,
        chatId,
        projectId,
        config,
      } = payload

      const modelNames = Object.keys(LLM_CONFIGS)
      if (!modelNames?.includes(model)) {
        this.sendMessage({
          type: WEBSOCKET_EVENTS.ERROR,
          payload: { message: 'Unknown model!' },
        })
        return
      }

      let chat: Chat | null = chatId
        ? await db.chat.findUnique({
            where: { id: chatId, userId: this.userId },
          })
        : null

      if (chatId && !chat) {
        this.sendMessage({
          type: WEBSOCKET_EVENTS.ERROR,
          payload: { message: 'Chat not found' },
        })
        return
      }

      if (!chat) {
        const title = message.split(' ').slice(0, 5).join(' ') + '...'
        chat = await db.chat.create({
          data: {
            userId: this.userId,
            title: title,
            projectId: projectId ? projectId : null,
            isGenerating: true,
          },
        })
      }

      if (!chatId) {
        this.sendMessage({
          type: WEBSOCKET_EVENTS.NEW_CHAT_START,
          payload: chat,
        })
      } else {
        chat = await db.chat.update({
          where: { id: chat.id },
          data: { isGenerating: true },
        })
        this.sendMessage({
          type: WEBSOCKET_EVENTS.UPDATE_CHAT,
          payload: chat,
        })
      }

      const userTokenUsage = calculateTokenUsage(message)
      const userMessage = await db.message.create({
        data: {
          userId: chat!.userId,
          projectId: chat!.projectId,
          chatId: chat!.id,
          content: message,
          role: 'user',
          model: model,
          tokenUsage: userTokenUsage,
        },
      })

      this.sendMessage({
        type: WEBSOCKET_EVENTS.USER_MESSAGE,
        payload: userMessage,
      })

      await this.generateAIResponse({ chat, model, config })
    } catch (error) {
      console.error('Chat message error:', error)
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Internal server error' },
      })
    }
  }

  private async generateAIResponse({
    chat,
    model,
    config,
  }: {
    chat: Chat
    model: string
    config?: Record<string, unknown>
  }) {
    try {
      if (!this.userId) {
        throw new Error('User not authenticated for AI response generation')
      }

      const requestUserSession = getOrCreateUserSession(this.userId)
      const abortController = new AbortController()
      requestUserSession.generations[chat.id] = abortController

      let systemPrompt = systemPromptHelpfulAssistant

      let projectInfo: { type: string; projectPath: string | null } | undefined

      if (chat.projectId) {
        const project = await db.project.findUnique({
          where: { id: chat.projectId },
          select: { systemPrompt: true, type: true, projectPath: true },
        })

        if (project) {
          projectInfo = { type: project.type, projectPath: project.projectPath }
        }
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
          systemPrompt = systemPromptCodingAgent
        }
      }

      let emptyAiMessage: Message | null = null

      const generationSession = getOrCreateUserSession(chat.userId)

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
            emptyAiMessage = message
            generationSession.generationStates[chat.id] = {
              chatId: chat.id,
              userId: chat.userId,
              messageId: message.id,
              message,
              chunks: [],
            }
            this.sendMessage({
              type: WEBSOCKET_EVENTS.MESSAGE_STREAM_START,
              payload: message,
            })
          }

          callbacks.onStreamChunk = (chunk: WebSocketMessage) => {
            this.sendMessage(chunk)
            const state = generationSession.generationStates[chat.id]
            if (state) {
              state.chunks.push(chunk)
            }
          }

          callbacks.onStreamEnd = (chunk: WebSocketMessage) => {
            this.sendMessage(chunk)
            const state = generationSession.generationStates[chat.id]
            if (state) {
              state.chunks.push(chunk)
            }
          }

          callbacks.onToolMessage = (chunk: WebSocketMessage) => {
            this.sendMessage(chunk)
            const state = generationSession.generationStates[chat.id]
            if (state) {
              state.chunks.push(chunk)
            }
          }

          callbacks.onError = (message: string) => {
            this.sendMessage({
              type: WEBSOCKET_EVENTS.ERROR,
              payload: { message },
            })
          }

          callbacks.onEnd = () => {
            this.sendMessage({
              type: WEBSOCKET_EVENTS.END,
              payload: {},
            })
          }
        },
      })
    } catch (error: unknown) {
      console.error('AI generation error:', error)
      if (error instanceof Error && error.name !== 'AbortError') {
        this.sendMessage({
          type: WEBSOCKET_EVENTS.ERROR,
          payload: { message: 'AI generation failed' },
        })
      }
    } finally {
      clearUserGeneration(chat.userId, chat.id)
      const updatedChat = await db.chat.update({
        where: { id: chat.id },
        data: { isGenerating: false },
      })
      this.sendMessage({
        type: WEBSOCKET_EVENTS.UPDATE_CHAT,
        payload: updatedChat,
      })
    }
  }

  private async handleRegenerateMessage(payload: unknown) {
    if (!this.userId) {
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: {
          message: 'Not authenticated. Please provide a valid token.',
        },
      })
      return
    }

    try {
      const {
        model = LLM_DEFAULT_MODEL,
        chatId,
        messageId,
        config,
      } = payload as {
        model?: string
        chatId: string
        messageId: string
        config?: Record<string, unknown>
      }

      const modelNames = Object.keys(LLM_CONFIGS)
      if (!modelNames?.includes(model)) {
        this.sendMessage({
          type: WEBSOCKET_EVENTS.ERROR,
          payload: { message: 'Unknown model!' },
        })
        return
      }

      let chat: Chat | null = chatId
        ? await db.chat.findUnique({
            where: { id: chatId, userId: this.userId },
          })
        : null

      if (!chat) {
        this.sendMessage({
          type: WEBSOCKET_EVENTS.ERROR,
          payload: { message: 'Chat not found' },
        })
        return
      }

      chat = await db.chat.update({
        where: { id: chat.id },
        data: { isGenerating: true },
      })
      this.sendMessage({
        type: WEBSOCKET_EVENTS.UPDATE_CHAT,
        payload: chat,
      })

      const targetMessage = await db.message.findFirst({
        where: {
          id: messageId,
          chatId,
        },
      })

      if (!targetMessage) {
        this.sendMessage({
          type: WEBSOCKET_EVENTS.ERROR,
          payload: { message: 'Message not found' },
        })
        return
      }

      await db.message.updateMany({
        where: {
          chatId: chat.id,
          createdAt: {
            gte: targetMessage?.createdAt,
          },
        },
        data: {
          deletedAt: new Date(),
        },
      })

      await this.generateAIResponse({
        chat,
        model,
        config,
      })
    } catch (error) {
      console.error('Chat message error:', error)
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Internal server error' },
      })
    }
  }

  private async handleEditMessage(payload: unknown) {
    if (!this.userId) {
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: {
          message: 'Not authenticated. Please provide a valid token.',
        },
      })
      return
    }

    try {
      const { chatId, messageId, content } = payload as {
        chatId: string
        messageId: string
        content: string
      }

      const message = await db.message.findFirst({
        where: { id: messageId, chatId, userId: this.userId, deletedAt: null },
        include: { MessageTool: true },
      })

      if (!message) {
        this.sendMessage({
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

      const updatedMessage = await db.message.update({
        where: { id: messageId },
        data: updateData,
        include: { MessageTool: true },
      })

      this.sendMessage({
        type: WEBSOCKET_EVENTS.MESSAGE_EDITED,
        payload: updatedMessage,
      })
    } catch (error) {
      console.error('Edit message error:', error)
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Failed to edit message' },
      })
    }
  }

  private async handleForkChat(payload: unknown) {
    if (!this.userId) {
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: {
          message: 'Not authenticated. Please provide a valid token.',
        },
      })
      return
    }

    try {
      const { chatId, messageId } = payload as {
        chatId: string
        messageId: string
      }

      const sourceChat = await db.chat.findUnique({
        where: { id: chatId, userId: this.userId },
      })

      if (!sourceChat) {
        this.sendMessage({
          type: WEBSOCKET_EVENTS.ERROR,
          payload: { message: 'Chat not found' },
        })
        return
      }

      const targetMessage = await db.message.findFirst({
        where: { id: messageId, chatId, deletedAt: null },
      })

      if (!targetMessage) {
        this.sendMessage({
          type: WEBSOCKET_EVENTS.ERROR,
          payload: { message: 'Message not found' },
        })
        return
      }

      const messagesToCopy = await db.message.findMany({
        where: {
          chatId,
          deletedAt: null,
          createdAt: { lte: targetMessage.createdAt },
        },
        include: { MessageTool: true },
        orderBy: { createdAt: 'asc' },
      })

      const forkedChat = await db.chat.create({
        data: {
          userId: this.userId,
          title: `Fork: ${sourceChat.title}`,
          projectId: sourceChat.projectId,
          parentChatId: sourceChat.id,
          forkMessageId: messageId,
          isGenerating: false,
        },
      })

      for (const msg of messagesToCopy) {
        const newMessage = await db.message.create({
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
            await db.messageTool.create({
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

      this.sendMessage({
        type: WEBSOCKET_EVENTS.FORK_CHAT_CREATED,
        payload: forkedChat,
      })
    } catch (error) {
      console.error('Fork chat error:', error)
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Failed to fork chat' },
      })
    }
  }

  private async handleLikeMessage(payload: unknown) {
    const { chatId, messageId, value } = payload as {
      chatId: string
      messageId: string
      value: number
    }

    const message = await db.message.findFirst({
      where: {
        id: messageId,
        chatId,
      },
    })

    if (!message) {
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Message not found' },
      })
      return
    }

    await db.message.update({
      where: {
        id: messageId,
        chatId,
      },
      data: {
        like: value,
      },
    })

    this.sendMessage({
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

  private async handleCancelGeneration(payload: CancelMessage) {
    const { chatId } = payload

    if (!chatId) {
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'ChatId required' },
      })
      return
    }

    if (!this.userId) {
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: {
          message: 'Not authenticated. Please provide a valid token.',
        },
      })
      return
    }

    const session = getUserSession(this.userId)
    const abortController = session?.generations[chatId]

    if (!abortController) {
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Chat not found' },
      })
      return
    }

    abortController.abort()
    clearUserGeneration(this.userId, chatId)

    this.sendMessage({
      type: WEBSOCKET_EVENTS.CANCELLED,
      payload: { chatId },
    })
  }

  public sendMessage(message: WebSocketMessage) {
    try {
      let targetWs = this.ws
      if (this.userId) {
        const session = getUserSession(this.userId)
        if (session?.connection) {
          targetWs = session.connection
        }
      }

      targetWs.send(JSON.stringify(message))
    } catch (error) {
      console.error('Error sending WebSocket message:', error)
    }
  }

  public cleanup() {
    if (this.userId) {
      removeUserConnection(this.userId)
      if (isSessionEmpty(this.userId)) {
        const session = getUserSession(this.userId)
        if (session) {
          session.generations = {}
          session.generationStates = {}
        }
      }
    }
  }
}

export function handleWebSocketUpgrade(req: Request): Response | undefined {
  try {
    const upgrade = req.headers.get('upgrade')

    if (upgrade !== 'websocket') {
      return new Response('Expected websocket upgrade', { status: 400 })
    }

    return new Response('WebSocket endpoint', {
      status: 101,
      headers: {
        Upgrade: 'websocket',
        Connection: 'Upgrade',
        'Sec-WebSocket-Accept': 's3pPLMBiTxaQ9kYGzzhZRbK+xOo=',
      },
    })
  } catch (error) {
    console.error('WebSocket upgrade error:', error)
  }

  return new Response('WebSocket upgrade failed', { status: 400 })
}
