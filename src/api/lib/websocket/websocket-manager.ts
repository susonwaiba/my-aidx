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
import { WebsocketData } from '@/types/websocket'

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

// Store active WebSocket connections and generation sessions
const activeConnections = new Map<string, Bun.ServerWebSocket<WebsocketData>>()
const activeGenerations = new Map<string, AbortController>()

interface ActiveGenerationState {
  chatId: string
  userId: string
  messageId: string
  message: Message
  chunks: WebSocketMessage[]
}

// Track in-flight generations so we can re-stream
// partial results to a new WebSocket connection when
// the user refreshes the page and reconnects.
const activeGenerationStates = new Map<string, ActiveGenerationState>() // key: chatId

export class WebSocketManager {
  private ws: Bun.ServerWebSocket<WebsocketData> // Bun's WebSocket type
  private userId: string | null = null
  private sessionId: string | null = null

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
          })
          if (this.userId) {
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

      // Store connection with user ID
      activeConnections.set(user.id, this.ws)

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

    for (const state of activeGenerationStates.values()) {
      if (state.userId !== this.userId && chatId !== state.message.chatId) {
        continue
      }

      // Re-send the start event for this AI message
      this.sendMessage({
        type: 'message_stream_start',
        payload: state.message,
      })

      // Re-send all buffered stream events in order
      for (const chunk of state.chunks) {
        this.sendMessage(chunk)
      }
    }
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
      const abortController = new AbortController()
      activeGenerations.set(chat.id, abortController)

      // Default system prompt if none is specified in the project
      let systemPrompt = systemPromptHelpfulAssistant

      // If chat has a projectId, check if the project has a custom systemPrompt
      if (chat.projectId) {
        const project = await db.project.findUnique({
          where: { id: chat.projectId },
        })
        if (
          project &&
          project.systemPrompt &&
          project.systemPrompt.trim() !== ''
        ) {
          systemPrompt = project.systemPrompt
        } else {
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

      // Track this in-flight generation so we can
      // replay partial results on reconnect.
      activeGenerationStates.set(chat.id, {
        chatId: chat.id,
        userId: chat.userId,
        messageId: emptyAiMessage.id,
        message: emptyAiMessage,
        chunks: [],
      })

      const toolIdVsMessageId: Record<string, string> = {}
      await createCompletion({
        model: model,
        think: config?.think,
        // verbose: true,
        systemPrompt: systemPrompt,
        messages: formattedMessages,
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
            activeGenerationStates.set(chat.id, {
              chatId: chat.id,
              userId: chat.userId,
              messageId: emptyAiMessage.id,
              message: emptyAiMessage,
              chunks: [],
            })
          }
          const streamChunk: WebSocketMessage = {
            type: 'message_stream',
            payload: {
              id: emptyAiMessage.id,
              responseJson: val._printableFields,
            },
          }
          this.sendMessage(streamChunk)

          const state = activeGenerationStates.get(chat.id)
          if (state) {
            state.chunks.push(streamChunk)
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

          const state = activeGenerationStates.get(chat.id)
          if (state) {
            state.chunks.push(endChunk)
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
            if (val.id.startsWith('run-') && val.id.includes('-tool-')) {
              const previousId = val.id.split('-tool-')[1]
              if (previousId && toolIdVsMessageId[previousId]) {
                const newMessageTool = await db.messageTool.create({
                  data: {
                    chatId: chat.id,
                    messageId: toolIdVsMessageId[previousId],
                    toolCallId: previousId,
                    responseJson: {
                      ...val._printableFields,
                      status: val.lc_kwargs.status,
                    },
                  },
                })
                const toolChunk: WebSocketMessage = {
                  type: 'message_stream',
                  payload: {
                    id: toolIdVsMessageId[previousId],
                    MessageTool: [newMessageTool],
                  },
                }
                this.sendMessage(toolChunk)

                const state = activeGenerationStates.get(chat.id)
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
    } catch (error) {
      console.error('AI generation error:', error)
      this.sendMessage({
        type: 'error',
        payload: { message: 'AI generation failed' },
      })
    } finally {
      activeGenerations.delete(chat.id)
      activeGenerationStates.delete(chat.id)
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

  private async handleCancelGeneration(payload: CancelMessage) {
    const { chatId } = payload
    if (chatId) {
      const abortController = activeGenerations.get(chatId)

      if (abortController) {
        abortController.abort()
        activeGenerations.delete(chatId)
        console.log(`Generation cancelled:`, { chatId })
        this.sendMessage({ type: 'cancelled', payload: { chatId } })
      } else {
        this.sendMessage({
          type: 'error',
          payload: { message: 'Chat not found' },
        })
      }
    }
  }

  private sendMessage(message: WebSocketMessage) {
    try {
      // Prefer the latest active connection for this user so that
      // long-running generations can continue streaming even if the
      // client refreshes and establishes a new WebSocket connection.
      const targetWs =
        this.userId && activeConnections.get(this.userId)
          ? activeConnections.get(this.userId)!
          : this.ws

      targetWs.send(JSON.stringify(message))
    } catch (error) {
      console.error('Error sending WebSocket message:', error)
    }
  }

  private cleanup() {
    if (this.userId) {
      activeConnections.delete(this.userId)
    }
    if (this.sessionId) {
      activeGenerations.delete(this.sessionId)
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
