import { db } from '@/api/lib/db'
import { getCurrentUser } from '@/api/lib/auth'
import { calculateTokenUsage } from '@/api/lib/llm/token-helper'
import { mapDbMessagesForLlm } from '@/llm/message-helper'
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
import { createCompletion } from '@/llm/completion'
import { Chat, Message } from '@generated/prisma'
import { ProjectType } from '@/lib/project-type'
import { WebsocketData } from '@/types/websocket'
import { mergeMessageWithData } from '@/lib/chat-helper'

export interface WebSocketMessage {
  type: string
  payload: any
  token?: string
}

export interface ChatMessage {
  message: string
  model?: string
  chatId?: string
  projectId?: string
  token?: string
  config?: Record<string, any>
}

export interface CancelMessage {
  chatId: string
}

// Centralized tracking for all websocket-related state per user
interface UserWebSocketSession {
  connection?: Bun.ServerWebSocket<WebsocketData>
  generations: Record<string, AbortController> // key: chatId
  generationStates: Record<string, ActiveGenerationState> // key: chatId
}

const userSessions: Record<string, UserWebSocketSession> = {}

function getOrCreateUserSession(userId: string): UserWebSocketSession {
  if (!userSessions[userId]) {
    userSessions[userId] = {
      connection: undefined,
      generations: {},
      generationStates: {},
    }
  }
  return userSessions[userId]
}

interface ActiveGenerationState {
  chatId: string
  userId: string
  messageId: string
  message: Message
  chunks: WebSocketMessage[]
}

export class WebSocketManager {
  private ws: Bun.ServerWebSocket<WebsocketData> // Bun's WebSocket type
  private userId: string | null = null

  constructor(ws: Bun.ServerWebSocket<WebsocketData>) {
    this.ws = ws
    this.setupEventHandlers()
  }

  private setupEventHandlers() {
    // Bun WebSocket doesn't have onopen, onmessage, etc.
    // Instead, we handle messages through the server's websocket.message handler
    console.debug('WebSocket connection established')

    this.sendMessage({
      type: 'connected',
      payload: { message: 'Connected to chat server' },
    })
  }

  public async handleIncomingMessage(message: any) {
    try {
      const data: WebSocketMessage =
        typeof message === 'string' ? JSON.parse(message) : message

      // If not authenticated, try to authenticate with token from payload
      if (!this.userId && this.ws.data.token) {
        await this.handleAuthentication({ token: this.ws.data.token })
        // If authentication successful, continue with chat message
        if (this.userId) {
          await this.handleMessage(data)
        }
      } else if (!this.userId) {
        // If not authenticated and no token provided, send error
        this.sendMessage({
          type: 'error',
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
        type: 'error',
        payload: { message: 'Invalid message format' },
      })
    }
  }

  private async handleMessage(data: WebSocketMessage) {
    switch (data.type) {
      case 'fetch_project': {
        if (data.payload?.id) {
          getProject({ id: data.payload.id }).then((val) => {
            this.sendMessage({
              type: 'project',
              payload: val,
            })
            if (
              this.userId &&
              val?.type === ProjectType.DOCKER_CONTAINER_NEXTJS
            ) {
              setupDockerContainerForProject({
                userId: this.userId,
                projectId: data.payload.id,
                onMessage: async (message) => {
                  this.sendMessage({
                    type: 'toast_notification',
                    payload: message,
                  })
                  console.log('Setup container message:', message)
                },
              })
            }
          })
        }
        break
      }
      case 'fetch_recent_chats': {
        if (data.payload?.projectId) {
          this.handleMessage({
            type: 'fetch_project',
            payload: {
              id: data.payload?.projectId,
            },
          })
        }
        getRecentChats(data.payload).then((val) => {
          this.sendMessage({
            type: 'recent_chats',
            payload: val,
          })
        })
        break
      }
      case 'fetch_chat_messages':
        if (data.payload?.chatId) {
          // After reconnect, re-stream any active generations
          // for this user so that the client can reconstruct
          // in-progress responses after a page refresh.
          this.replayActiveGenerationsForUser(data.payload.chatId)
          // getChat({ id: data.payload.chatId }).then((val) => {
          //   this.sendMessage({ type: 'update_chat', payload: val })
          // })
          getChatMessages(data.payload).then((val) => {
            this.sendMessage({
              type: 'chat_messages',
              payload: val,
            })
          })
        } else {
          this.sendMessage({
            type: 'error',
            payload: { message: 'ChatId not found' },
          })
        }
        break
      case 'chat_message':
        await this.handleChatMessage(data.payload)
        break
      case 'cancel_generation':
        await this.handleCancelGeneration(data.payload)
        break
      case 'regenerate_message':
        await this.handleRegenerateMessage(data.payload)
        break
      case 'fork_chat':
        await this.handleForkChat(data.payload)
        break
      case 'edit_message':
        await this.handleEditMessage(data.payload)
        break
      case 'like_message': {
        const { chatId, messageId, value } = data.payload as any
        const message = await db.message.findFirst({
          where: {
            id: messageId,
            chatId,
          },
        })
        if (!message) {
          this.sendMessage({
            type: 'error',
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
          type: 'message_like_updated',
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
        break
      }
      default:
        this.sendMessage({
          type: 'error',
          payload: { message: 'Unknown message type' },
        })
    }
  }

  private async handleAuthentication(payload: { token: string }) {
    try {
      console.debug(
        'WebSocket authentication attempt with token:',
        payload.token ? 'present' : 'missing'
      )

      if (!payload.token) {
        throw new Error('No token provided')
      }

      // Create a mock request object for authentication
      const mockRequest = {
        headers: new Headers({
          Cookie: `${env.APP_KEY}_session_token=${payload.token}`,
        }),
      } as Request

      const user = await getCurrentUser(mockRequest)
      console.debug('WebSocket authentication successful for user:', user.id)
      this.userId = user.id

      // Store/update connection for this user
      const session = getOrCreateUserSession(user.id)
      session.connection = this.ws

      this.sendMessage({ type: 'authenticated', payload: { userId: user.id } })
    } catch (error) {
      console.error('WebSocket authentication error:', error)
      this.sendMessage({
        type: 'error',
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

    const session = userSessions[this.userId]
    if (!session) return

    const state = session.generationStates[chatId]
    if (!state) return

    // Rebuild a single merged message from the original message and all chunks
    let mergedMessage: any = {
      ...state.message,
      MessageTool: (state.message as any)['MessageTool'] ?? [],
    }

    for (const chunk of state.chunks) {
      mergedMessage = mergeMessageWithData(mergedMessage, chunk.payload)
    }

    // Send a single start event with the fully merged message
    this.sendMessage({
      type: 'message_stream_start',
      payload: mergedMessage,
    })
  }

  private async handleChatMessage(payload: ChatMessage) {
    console.debug('WebSocket chat message received, userId:', this.userId)

    if (!this.userId) {
      console.debug('WebSocket chat message rejected: Not authenticated')
      this.sendMessage({
        type: 'error',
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
          type: 'error',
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
          type: 'error',
          payload: { message: 'Chat not found' },
        })
        return
      }

      // Create a new chat if none exists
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

      // Send new chat info if it's a new chat else send updated chat
      if (!chatId) {
        this.sendMessage({ type: 'new_chat_start', payload: chat })
      } else {
        chat = await db.chat.update({
          where: { id: chat.id },
          data: { isGenerating: true },
        })
        this.sendMessage({ type: 'update_chat', payload: chat })
      }

      // Calculate token usage for user message
      const userTokenUsage = calculateTokenUsage(message)
      // Save user message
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

      // Send user message confirmation
      this.sendMessage({
        type: 'user_message',
        payload: userMessage,
      })

      // Start AI generation
      await this.generateAIResponse({ chat, model, config })
    } catch (error) {
      console.error('Chat message error:', error)
      this.sendMessage({
        type: 'error',
        payload: { message: 'Internal server error' },
      })
    }
  }

  private async generateAIResponse({
    chat,
    model,
    config,
    parentMessageId,
    rootMessageId,
  }: {
    chat: Chat
    model: string
    config?: Record<string, any>
    parentMessageId?: string
    rootMessageId?: string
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

      // Get chat history to provide context
      const messages = await db.message.findMany({
        where: {
          chatId: chat.id,
          deletedAt: null,
        },
        include: {
          MessageTool: true,
        },
        orderBy: {
          createdAt: 'asc',
        },
      })
      const formattedMessages = mapDbMessagesForLlm(messages)

      // if (abortController.signal.aborted) {
      //   console.debug('Generation cancelled')
      //   return
      // }

      // Create empty AI message record for streaming
      let emptyAiMessage: Message = await db.message.create({
        data: {
          userId: chat.userId,
          projectId: chat.projectId,
          chatId: chat.id,
          content: '', // Empty content initially
          role: 'assistant',
          model: model,
          parentMessageId: parentMessageId,
          rootMessageId: rootMessageId,
          tokenUsage: 0, // Will be updated later
        },
      })
      // Send the empty AI message ID to frontend
      this.sendMessage({
        type: 'message_stream_start',
        payload: emptyAiMessage,
      })

      const generationSession = getOrCreateUserSession(chat.userId)
      // Track this in-flight generation so we can replay partial results on reconnect.
      generationSession.generationStates[chat.id] = {
        chatId: chat.id,
        userId: chat.userId,
        messageId: emptyAiMessage.id,
        message: emptyAiMessage,
        chunks: [],
      }

      const toolIdVsMessageId: Record<string, string> = {}
      await createCompletion({
        model: model,
        think: config?.think,
        // verbose: true,
        systemPrompt: systemPrompt,
        messages: formattedMessages,
        project: projectInfo,
        onMessage: async (val) => {
          if (
            val.id &&
            emptyAiMessage?.responseJson !== null &&
            (emptyAiMessage?.responseJson as any)?.id !== val.id
          ) {
            // Create empty AI message record for streaming
            emptyAiMessage = await db.message.create({
              data: {
                userId: chat.userId,
                projectId: chat.projectId,
                chatId: chat.id,
                content: '', // Empty content initially
                role: 'assistant',
                model: model,
                tokenUsage: 0, // Will be updated later
              },
            })

            // Send the empty AI message ID to frontend
            this.sendMessage({
              type: 'message_stream_start',
              payload: emptyAiMessage,
            })

            // Reset active generation state for this chat
            const generationSession = getOrCreateUserSession(chat.userId)
            generationSession.generationStates[chat.id] = {
              chatId: chat.id,
              userId: chat.userId,
              messageId: emptyAiMessage.id,
              message: emptyAiMessage,
              chunks: [],
            }
          }
          const streamChunk: WebSocketMessage = {
            type: 'message_stream',
            payload: {
              id: emptyAiMessage.id,
              responseJson: val._printableFields,
            },
          }
          this.sendMessage(streamChunk)

          const generationSession = userSessions[chat.userId]
          if (generationSession) {
            const state = generationSession.generationStates[chat.id]
            if (state) {
              state.chunks.push(streamChunk)
            }
          }
          if (val.tool_calls) {
            for (const tool of val.tool_calls) {
              if (tool.id) {
                toolIdVsMessageId[tool.id] = emptyAiMessage.id
              }
            }
          }
        },
        onFinalMessage: async (val) => {
          const endChunk: WebSocketMessage = {
            type: 'message_stream_end',
            payload: {
              id: emptyAiMessage.id,
              chatId: emptyAiMessage.chatId,
              projectId: emptyAiMessage.projectId,
              responseJson: val._printableFields,
            },
          }
          this.sendMessage(endChunk)

          const generationSession = userSessions[chat.userId]
          if (generationSession) {
            const state = generationSession.generationStates[chat.id]
            if (state) {
              state.chunks.push(endChunk)
            }
          }
          emptyAiMessage = await db.message.update({
            where: { id: emptyAiMessage.id },
            data: {
              content: val.content.toString(),
              responseJson: val._printableFields as any,
            },
          })
          // emptyAiMessage = null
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

            if (messageId && toolCallId) {
              const newMessageTool = await db.messageTool.create({
                data: {
                  chatId: chat.id,
                  messageId,
                  toolCallId,
                  responseJson: {
                    ...val._printableFields,
                    status: val.lc_kwargs.status,
                  },
                },
              })
              const toolChunk: WebSocketMessage = {
                type: 'message_stream',
                payload: {
                  id: messageId,
                  MessageTool: [newMessageTool],
                },
              }
              this.sendMessage(toolChunk)

              const generationSession = userSessions[chat.userId]
              if (generationSession) {
                const state = generationSession.generationStates[chat.id]
                if (state) {
                  state.chunks.push(toolChunk)
                }
              }
            }
          }
        },
        abortSignal: abortController.signal,
      })

      this.sendMessage({ type: 'end', payload: {} })
      console.log('End of generation')
    } catch (error: any) {
      console.error('AI generation error:', error)
      if (error?.name !== 'AbortError') {
        this.sendMessage({
          type: 'error',
          payload: { message: 'AI generation failed' },
        })
      }
    } finally {
      const session = userSessions[chat.userId]
      if (session) {
        delete session.generations[chat.id]
        delete session.generationStates[chat.id]
      }
      const updatedChat = await db.chat.update({
        where: { id: chat.id },
        data: { isGenerating: false },
      })
      this.sendMessage({ type: 'update_chat', payload: updatedChat })
    }
  }

  private async handleRegenerateMessage(payload: any) {
    if (!this.userId) {
      console.debug('WebSocket chat message rejected: Not authenticated')
      this.sendMessage({
        type: 'error',
        payload: {
          message: 'Not authenticated. Please provide a valid token.',
        },
      })
      return
    }

    try {
      const { model = LLM_DEFAULT_MODEL, chatId, messageId, config } = payload

      const modelNames = Object.keys(LLM_CONFIGS)
      if (!modelNames?.includes(model)) {
        this.sendMessage({
          type: 'error',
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
          type: 'error',
          payload: { message: 'Chat not found' },
        })
        return
      } else {
        chat = await db.chat.update({
          where: { id: chat.id },
          data: { isGenerating: true },
        })
        this.sendMessage({ type: 'update_chat', payload: chat })
      }

      const targetMessage = await db.message.findFirst({
        where: {
          id: messageId,
          chatId,
        },
      })
      if (!targetMessage) {
        this.sendMessage({
          type: 'error',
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

      // Start AI generation
      await this.generateAIResponse({
        chat,
        model,
        config,
        parentMessageId: targetMessage.id,
        rootMessageId: targetMessage.rootMessageId ?? targetMessage.id,
      })
    } catch (error) {
      console.error('Chat message error:', error)
      this.sendMessage({
        type: 'error',
        payload: { message: 'Internal server error' },
      })
    }
  }

  private async handleEditMessage(payload: {
    chatId: string
    messageId: string
    content: string
  }) {
    if (!this.userId) {
      this.sendMessage({
        type: 'error',
        payload: {
          message: 'Not authenticated. Please provide a valid token.',
        },
      })
      return
    }

    try {
      const { chatId, messageId, content } = payload

      const message = await db.message.findFirst({
        where: { id: messageId, chatId, userId: this.userId, deletedAt: null },
        include: { MessageTool: true },
      })
      if (!message) {
        this.sendMessage({
          type: 'error',
          payload: { message: 'Message not found' },
        })
        return
      }

      const updateData: Record<string, any> = { content }

      if (message.role === 'assistant' && message.responseJson) {
        const responseJson = { ...(message.responseJson as any), content }
        updateData.responseJson = responseJson
      }

      const updatedMessage = await db.message.update({
        where: { id: messageId },
        data: updateData,
        include: { MessageTool: true },
      })

      this.sendMessage({
        type: 'message_edited',
        payload: updatedMessage,
      })
    } catch (error) {
      console.error('Edit message error:', error)
      this.sendMessage({
        type: 'error',
        payload: { message: 'Failed to edit message' },
      })
    }
  }

  private async handleForkChat(payload: { chatId: string; messageId: string }) {
    if (!this.userId) {
      this.sendMessage({
        type: 'error',
        payload: {
          message: 'Not authenticated. Please provide a valid token.',
        },
      })
      return
    }

    try {
      const { chatId, messageId } = payload

      const sourceChat = await db.chat.findUnique({
        where: { id: chatId, userId: this.userId },
      })
      if (!sourceChat) {
        this.sendMessage({
          type: 'error',
          payload: { message: 'Chat not found' },
        })
        return
      }

      const targetMessage = await db.message.findFirst({
        where: { id: messageId, chatId, deletedAt: null },
      })
      if (!targetMessage) {
        this.sendMessage({
          type: 'error',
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
        type: 'fork_chat_created',
        payload: forkedChat,
      })
    } catch (error) {
      console.error('Fork chat error:', error)
      this.sendMessage({
        type: 'error',
        payload: { message: 'Failed to fork chat' },
      })
    }
  }

  private async handleCancelGeneration(payload: CancelMessage) {
    const { chatId } = payload
    if (chatId) {
      if (!this.userId) {
        this.sendMessage({
          type: 'error',
          payload: {
            message: 'Not authenticated. Please provide a valid token.',
          },
        })
        return
      }

      const session = userSessions[this.userId]
      const abortController = session?.generations[chatId]

      if (!abortController) {
        this.sendMessage({
          type: 'error',
          payload: { message: 'Chat not found' },
        })
        return
      }

      abortController.abort()
      delete session.generations[chatId]
      delete session.generationStates[chatId]
      console.log(`Generation cancelled:`, { chatId })
      this.sendMessage({ type: 'cancelled', payload: { chatId } })
    }
  }

  private sendMessage(message: WebSocketMessage) {
    try {
      // Prefer the latest active connection for this user so that
      // long-running generations can continue streaming even if the
      // client refreshes and establishes a new WebSocket connection.
      let targetWs = this.ws
      if (this.userId) {
        const session = userSessions[this.userId]
        if (session?.connection) {
          targetWs = session.connection
        }
      }

      targetWs.send(JSON.stringify(message))
    } catch (error) {
      console.error('Error sending WebSocket message:', error)
    }
  }

  private cleanup() {
    if (this.userId) {
      const session = userSessions[this.userId]
      if (session) {
        session.connection = undefined
        // Leave generations and states as-is; they are managed per chat lifecycle
        if (
          !session.connection &&
          Object.keys(session.generations).length === 0 &&
          Object.keys(session.generationStates).length === 0
        ) {
          delete userSessions[this.userId]
        }
      }
    }
  }
}

export function handleWebSocketUpgrade(req: Request): Response | undefined {
  try {
    // Check if this is a WebSocket upgrade request
    const upgrade = req.headers.get('upgrade')
    console.log('WebSocket upgrade request:', {
      upgrade,
      headers: Object.fromEntries(req.headers.entries()),
    })

    if (upgrade !== 'websocket') {
      return new Response('Expected websocket upgrade', { status: 400 })
    }

    // In Bun, WebSocket upgrades are handled by the server configuration
    // We need to return a response that indicates this is a WebSocket endpoint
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
