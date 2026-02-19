import { db } from '@/api/lib/db'
import { getCurrentUser } from '@/api/lib/auth'
import { createCompletionWithTools } from '@/api/lib/llm/completion'
import { calculateTokenUsage } from '@/api/lib/llm/token-helper'
import { callFunction, getTools } from '@/api/lib/llm/tools'
import { mapMessagesChatCompletion } from '@/api/lib/llm/message-helper'
import {
  systemPromptCodingAgent,
  systemPromptHelpfulAssistant,
} from '@/api/lib/llm/prompts/system-prompts'
import { LLM_CONFIGS, LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { env } from '@/env'
import { getRecentChats } from '@/api/services/chat.services'
import { getChatMessages } from '@/api/services/message.services'
import { getProject } from '@/api/services/project.services'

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
}

export interface CancelMessage {
  sessionId: string
}

// Store active WebSocket connections and generation sessions
const activeConnections = new Map<string, WebSocket>()
const activeGenerations = new Map<string, AbortController>()

export class WebSocketManager {
  private ws: any // Bun's WebSocket type
  private userId: string | null = null
  private sessionId: string | null = null

  constructor(ws: any) {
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
        if (data.payload?.projectId) {
          getProject({ id: data.payload.id }).then((val) => {
            this.sendMessage({
              type: 'project',
              payload: val,
            })
          })
        }
        break
      }
      case 'fetch_recent_chats': {
        if (data.payload?.projectId) {
          getProject({ id: data.payload.id }).then((val) => {
            this.sendMessage({
              type: 'project',
              payload: val,
            })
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
      const { message, model = LLM_DEFAULT_MODEL, chatId, projectId } = payload

      const modelNames = Object.keys(LLM_CONFIGS)
      if (!modelNames?.includes(model)) {
        this.sendMessage({
          type: 'error',
          payload: { message: 'Unknown model!' },
        })
        return
      }

      let chat = chatId
        ? await db.chat.findUnique({ where: { id: chatId } })
        : null

      if (chatId && (!chat || chat.userId !== this.userId)) {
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
          },
        })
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

      // Create a unique session ID for this generation
      this.sessionId = `${chat!.id}-${Date.now()}-${Math.random()}`
      const abortController = new AbortController()
      activeGenerations.set(this.sessionId, abortController)

      // Send new chat info if it's a new chat
      if (!chatId) {
        this.sendMessage({ type: 'new_chat_start', payload: chat })
      }

      // Send user message confirmation
      this.sendMessage({
        type: 'user_message',
        payload: userMessage,
      })

      // Start AI generation
      await this.generateAIResponse(chat!, userMessage, model, abortController)
    } catch (error) {
      console.error('Chat message error:', error)
      this.sendMessage({
        type: 'error',
        payload: { message: 'Internal server error' },
      })
    }
  }

  private async generateAIResponse(
    chat: any,
    userMessage: any,
    model: string,
    abortController: AbortController
  ) {
    try {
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

      let loopCounter = 1
      while (loopCounter > 0) {
        if (abortController.signal.aborted) {
          console.debug('Generation cancelled')
          return
        }

        // Get chat history to provide context
        const messages = await db.message.findMany({
          where: {
            chatId: chat.id,
            deletedAt: null,
          },
          orderBy: {
            createdAt: 'asc',
          },
        })

        const formattedMessages = mapMessagesChatCompletion(messages)
        let finalToolCalls: any[] = []

        // Create an AbortController for the completion
        const completionAbortController = new AbortController()

        // Create empty AI message record for streaming
        const emptyAiMessage = await db.message.create({
          data: {
            userId: chat.userId,
            projectId: chat.projectId,
            chatId: chat.id,
            content: '', // Empty content initially
            role: 'assistant',
            model: model,
            tokenUsage: 0, // Will be updated later
            rawResponseJson: null,
          },
        })

        // Send the empty AI message ID to frontend
        console.debug('Sending AI message_stream_start:', {
          messageId: emptyAiMessage.id,
          role: 'assistant',
          model: model,
        })
        this.sendMessage({
          type: 'message_stream_start',
          payload: emptyAiMessage,
        })

        // Small delay to ensure message_stream_start is processed before streaming begins
        // await new Promise((resolve) => setTimeout(resolve, 10))

        try {
          await createCompletionWithTools({
            model,
            systemPrompt: systemPrompt,
            messages: formattedMessages,
            projectId: chat.projectId ?? undefined,
            debug: 2,
            tools: chat.projectId
              ? await getTools({
                  projectId: chat.projectId ?? undefined,
                })
              : [],
            onMessage: async ({ message }) => {
              if (completionAbortController.signal.aborted) return
              // console.debug('Streaming AI message to client:', {
              //   messageId: emptyAiMessage.id,
              //   content: message?.content,
              //   role: message?.role,
              // })
              this.sendMessage({
                type: 'message_stream',
                payload: {
                  id: emptyAiMessage.id,
                  finish_reason: null,
                  ...message,
                },
              })
            },
            onReasoning: async ({ message }) => {
              this.sendMessage({
                type: 'reasoning_message_stream',
                payload: {
                  id: emptyAiMessage.id,
                  finish_reason: null,
                  ...message,
                },
              })
            },
            onToolsCall: async ({ tools }) => {
              if (completionAbortController.signal.aborted) return
              finalToolCalls = tools
              console.debug('Tools called:', tools)
            },
            onFinalMessage: async ({ message }) => {
              let content = message?.content?.toString() ?? ''
              if (abortController.signal.aborted) {
                content += '\n\n-- Cancelled by user'
              }

              // Calculate token usage for assistant message
              const assistantTokenUsage = calculateTokenUsage(content)

              // Update the existing message with final content and token usage
              const updatedAiMessage = await db.message.update({
                where: { id: emptyAiMessage.id },
                data: {
                  content: content,
                  tokenUsage: assistantTokenUsage,
                  rawResponseJson: JSON.stringify(message),
                },
              })

              // Send message_stream_end to indicate this message's streaming is complete
              this.sendMessage({
                type: 'message_stream_end',
                payload: {
                  id: emptyAiMessage.id,
                  message: { ...updatedAiMessage },
                },
              })

              // Continue to next iteration
              // loopCounter++
            },
            abortSignal: completionAbortController.signal,
          })
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') {
            console.debug('Completion was cancelled')
            return
          }
          throw error
        }

        // Handle tool calls
        if (finalToolCalls?.length && !abortController.signal.aborted) {
          for (const callIndex in finalToolCalls) {
            if (abortController.signal.aborted) break

            const toolCall = finalToolCalls[callIndex]
            const functionName = toolCall.function?.name

            if (functionName) {
              const argJson =
                toolCall.function?.arguments &&
                toolCall.function?.arguments !== ''
                  ? toolCall.function?.arguments
                  : '{}'

              const args = JSON.parse(argJson)
              let toolMessage = ''

              // Create empty tool message record for streaming
              const emptyToolMessage = await db.message.create({
                data: {
                  userId: chat.userId,
                  projectId: chat.projectId,
                  chatId: chat.id,
                  content: '', // Empty content initially
                  role: 'tool',
                  model: model,
                  tokenUsage: 0, // Will be updated later
                  rawResponseJson: null,
                },
              })

              // Send the empty tool message ID to frontend with tool call information
              console.debug('Sending tool message_stream_start:', {
                messageId: emptyToolMessage.id,
                role: 'tool',
                model: model,
                functionName: functionName,
                toolCall: toolCall,
              })
              this.sendMessage({
                type: 'message_stream_start',
                payload: {
                  id: emptyToolMessage.id,
                  role: 'tool',
                  model: model,
                  functionName: functionName,
                  toolCall: toolCall,
                },
              })

              // Small delay to ensure message_stream_start is processed before streaming begins
              await new Promise((resolve) => setTimeout(resolve, 10))

              try {
                toolMessage = await callFunction({
                  name: functionName,
                  args: args,
                  projectId: chat?.projectId ?? undefined,
                })
              } catch (error) {
                const errorMessage =
                  error instanceof Error ? error.message : 'Unknown error'
                toolMessage += `Error occurred while using tool: ${errorMessage}`
              }

              console.log(
                'Tool message: ' + functionName + ' -> ' + argJson + ' ->',
                toolMessage
              )

              // Calculate token usage for tool message
              const toolTokenUsage = calculateTokenUsage(toolMessage)
              const rawResponseJson = JSON.stringify({ toolCall })

              // Update the existing tool message with final content and token usage
              await db.message.update({
                where: { id: emptyToolMessage.id },
                data: {
                  content: toolMessage,
                  tokenUsage: toolTokenUsage,
                  rawResponseJson: rawResponseJson,
                },
              })

              // Send the result back to the client
              console.debug('Sending tool message stream:', {
                messageId: emptyToolMessage.id,
                content: toolMessage,
                functionName: functionName,
              })
              this.sendMessage({
                type: 'message_stream',
                payload: {
                  id: emptyToolMessage.id,
                  message: {
                    role: 'tool',
                    content: toolMessage,
                    rawResponseJson: rawResponseJson,
                  },
                  tokenUsage: toolTokenUsage,
                  finish_reason: null,
                },
              })

              // Send message_stream_end to indicate this tool message's streaming is complete
              this.sendMessage({
                type: 'message_stream_end',
                payload: {
                  id: emptyToolMessage.id,
                  message: {
                    role: 'tool',
                    content: toolMessage,
                    rawResponseJson: rawResponseJson,
                  },
                },
              })

              // Continue to next iteration
              loopCounter++
            }
          }
        }

        loopCounter--
      }

      this.sendMessage({ type: 'end', payload: {} })
      console.log('End of generation')
    } catch (error) {
      console.error('AI generation error:', error)
      this.sendMessage({
        type: 'error',
        payload: { message: 'AI generation failed' },
      })
    } finally {
      // Clean up the session
      if (this.sessionId) {
        activeGenerations.delete(this.sessionId)
        this.sessionId = null
      }
    }
  }

  private async handleCancelGeneration(payload: CancelMessage) {
    const { sessionId } = payload
    const abortController = activeGenerations.get(sessionId)

    if (abortController) {
      abortController.abort()
      activeGenerations.delete(sessionId)
      console.log(`Generation cancelled for session: ${sessionId}`)
      this.sendMessage({ type: 'cancelled', payload: { sessionId } })
    } else {
      this.sendMessage({
        type: 'error',
        payload: { message: 'Session not found' },
      })
    }
  }

  private sendMessage(message: WebSocketMessage) {
    try {
      this.ws.send(JSON.stringify(message))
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
