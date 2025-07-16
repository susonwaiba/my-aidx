import {
  ChatCompletionChunk,
  ChatCompletionMessageParam,
} from 'openai/resources/chat'
import { createCompletion } from '@/api/lib/llm/completion'
import { calculateTokenUsage } from '@/api/lib/llm/token-helper'
import { callFunction, getTools } from '@/api/lib/llm/tools'
import { db } from '@/api/lib/db'
import { mapMessagesChatCompletion } from '@/api/lib/llm/message-helper'
import {
  systemPromptCodingAgent,
  systemPromptHelpfulAssistant,
} from '@/api/lib/llm/prompts/system-prompts'
import { getCurrentUser } from '@/api/lib/auth'
import { LLM_CONFIGS } from '@/lib/llmConfig'
import { setupDockerContainerForProject } from '@/api/lib/docker'

// Store active generation sessions for cancellation
const activeGenerations = new Map<string, AbortController>()

export const chatsRoute = {
  async POST(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)

      const {
        message,
        model = process.env.DEFAULT_MODEL_NAME,
        chatId,
        projectId,
      } = await req.json()

      const modelNames = Object.keys(LLM_CONFIGS)
      if (!modelNames?.includes(model)) {
        throw new Error('Error: Unknown model!')
      }

      let chat = chatId
        ? await db.chat.findUnique({ where: { id: chatId } })
        : null

      if (chatId && (!chat || chat.userId !== currentUser.id)) {
        return new Response(JSON.stringify({ error: 'Chat not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Create a new chat if none exists
      if (!chat) {
        const title = message.split(' ').slice(0, 5).join(' ') + '...'
        chat = await db.chat.create({
          data: {
            userId: currentUser.id,
            title: title,
            projectId: projectId ? projectId : null,
          },
        })
        // await notifyClientToUpdateChats(Number(session.user.id), chat.projectId)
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
      const sessionId = `${chat!.id}-${Date.now()}-${Math.random()}`
      const abortController = new AbortController()
      activeGenerations.set(sessionId, abortController)

      try {
        const stream = new ReadableStream({
          async start(controller) {
            const encoder = new TextEncoder()
            let isCancelled = false

            // Check for explicit cancellation
            const checkCancellation = () => {
              if (abortController.signal.aborted) {
                isCancelled = true
                return true
              }
              return false
            }

            try {
              if (!chatId) {
                if (checkCancellation()) return
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({ type: 'newChat', chat: chat! })}\n\n`
                  )
                )
              }
              if (userMessage) {
                if (checkCancellation()) return
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({
                      type: 'message',
                      message: { ...userMessage, content: undefined },
                    })}\n\n`
                  )
                )
              }

              // Default system prompt if none is specified in the project
              let systemPrompt = systemPromptHelpfulAssistant

              // If chat has a projectId, check if the project has a custom systemPrompt
              if (chat!.projectId) {
                const project = await db.project.findUnique({
                  where: { id: chat!.projectId },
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
              let loopCounter2 = 1
              while (loopCounter > 0 && !isCancelled) {
                if (checkCancellation()) break

                console.log('Current -> loopCounter2:', loopCounter2)
                // Get chat history to provide context
                const messages =
                  (await db.message.findMany({
                    where: {
                      chatId: chat!.id,
                      deletedAt: null,
                    },
                    orderBy: {
                      createdAt: 'asc',
                    },
                  })) || []
                const formattedMessages: ChatCompletionMessageParam[] =
                  mapMessagesChatCompletion(messages)

                let finalToolCalls: Array<ChatCompletionChunk.Choice.Delta.ToolCall> =
                  []

                // Create an AbortController for the completion
                const completionAbortController = new AbortController()

                // Check for cancellation periodically during completion
                const checkCompletionCancellation = () => {
                  if (checkCancellation()) {
                    completionAbortController.abort()
                    return true
                  }
                  return false
                }

                try {
                  await createCompletion({
                    model,
                    systemPrompt: systemPrompt,
                    messages: formattedMessages,
                    projectId: chat!.projectId ?? undefined,
                    // debug: 2,
                    debug: false,
                    tools: chat!.projectId
                      ? await getTools({
                          projectId: chat!.projectId ?? undefined,
                        })
                      : [],
                    onMessage: async ({ message }) => {
                      if (checkCompletionCancellation()) return
                      console.log('Streaming message to client:', message)
                      controller.enqueue(
                        encoder.encode(
                          `data: ${JSON.stringify({
                            type: 'message_stream',
                            message,
                            finish_reason: null,
                          })}\n\n`
                        )
                      )
                    },
                    onToolsCall: async ({ tools }) => {
                      if (checkCompletionCancellation()) return
                      finalToolCalls = tools
                      console.log('Tools called:', tools)
                    },
                    onFinalMessage: async ({ message }) => {
                      let content = message?.content?.toString() ?? ''
                      if (isCancelled) {
                        content += '\n\n-- Cancelled by user'
                      }
                      // Calculate token usage for assistant message
                      const assistantTokenUsage = calculateTokenUsage(content)
                      const aiMessage = await db.message.create({
                        data: {
                          userId: chat!.userId,
                          projectId: chat!.projectId,
                          chatId: chat!.id,
                          content: content,
                          role: 'assistant',
                          model: model,
                          tokenUsage: assistantTokenUsage,
                          rawResponseJson: JSON.stringify(message),
                        },
                      })

                      controller.enqueue(
                        encoder.encode(
                          `data: ${JSON.stringify({
                            type: 'message',
                            message: { ...aiMessage, content: undefined },
                          })}\n\n`
                        )
                      )
                    },
                    abortSignal: completionAbortController.signal,
                  })
                } catch (error) {
                  if (error instanceof Error && error.name === 'AbortError') {
                    console.log('Completion was cancelled')
                    // Even when cancelled, we should save the partial content
                    // The completion function should have called onFinalMessage with partial content
                    return
                  }
                  throw error
                }

                if (finalToolCalls?.length && !isCancelled) {
                  for (const callIndex in finalToolCalls) {
                    if (checkCancellation()) break

                    const toolCall = finalToolCalls[callIndex]
                    const functionName = toolCall.function?.name
                    // Call the function and get the result
                    if (functionName) {
                      const argJson =
                        toolCall.function?.arguments &&
                        toolCall.function?.arguments !== ''
                          ? toolCall.function?.arguments
                          : '{}'

                      const args = JSON.parse(argJson)
                      let toolMessage = ''
                      try {
                        toolMessage = await callFunction({
                          name: functionName,
                          args: args,
                          projectId: chat?.projectId ?? undefined,
                        })
                      } catch (error) {
                        const errorMessage =
                          error instanceof Error
                            ? error.message
                            : 'Unknown error'
                        toolMessage += `Error occurred while using tool: ${errorMessage}`
                      }
                      console.log(
                        'Tool message: ' +
                          functionName +
                          ' -> ' +
                          argJson +
                          ' ->',
                        toolMessage
                      )
                      // Save the complete tool message
                      const rawResponseJson = JSON.stringify({
                        toolCall,
                      })
                      // Calculate token usage for tool message
                      const toolTokenUsage = calculateTokenUsage(toolMessage)
                      await db.message.create({
                        data: {
                          userId: chat!.userId,
                          projectId: chat!.projectId,
                          chatId: chat!.id,
                          content: toolMessage,
                          role: 'tool',
                          model: model,
                          tokenUsage: toolTokenUsage,
                          rawResponseJson: rawResponseJson,
                        },
                      })

                      // Send the result back to the client
                      controller.enqueue(
                        encoder.encode(
                          `data: ${JSON.stringify({
                            type: 'message_stream',
                            message: {
                              role: 'tool',
                              content: `${toolMessage}`,
                              rawResponseJson,
                            },
                            tokenUsage: toolTokenUsage,
                            finish_reason: null,
                          })}\n\n`
                        )
                      )

                      // Lets 2nd iteration to run
                      loopCounter++
                      loopCounter2++
                    }
                  }
                }

                loopCounter--
                loopCounter2++
              }

              controller.enqueue(encoder.encode(`data: {"type": "end"}\n\n`))
              console.log('End of stream')
            } catch (error) {
              controller.error(error)
            } finally {
              // Clean up the session
              activeGenerations.delete(sessionId)
              if (!isCancelled) {
                controller.close()
              }
            }
          },
        })

        return new Response(stream, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
            'X-Session-ID': sessionId, // Send session ID to client
          },
        })
      } catch (error) {
        // Clean up on error
        activeGenerations.delete(sessionId)
        console.error('AI API error:', error)
        return new Response(JSON.stringify({ error: 'AI API error' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      }
    } catch (error) {
      console.error('Chat error:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },

  async DELETE(req: Request) {
    try {
      await getCurrentUser(req) // Verify user is authenticated
      const { sessionId } = await req.json()

      if (!sessionId) {
        return new Response(JSON.stringify({ error: 'Session ID required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const abortController = activeGenerations.get(sessionId)
      if (abortController) {
        abortController.abort()
        activeGenerations.delete(sessionId)
        console.log(`Generation cancelled for session: ${sessionId}`)
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      } else {
        return new Response(JSON.stringify({ error: 'Session not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }
    } catch (error) {
      console.error('Cancel generation error:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },

  async GET(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)

      const { searchParams } = new URL(req.url)
      const chatId = searchParams.get('chatId')
      const projectId = searchParams.get('projectId')

      if (chatId) {
        const chat = await db.chat.findUnique({
          where: { id: chatId, userId: currentUser.id },
        })
        if (!chat) {
          return new Response(JSON.stringify({ error: 'Chat not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          })
        }

        console.log('Chat found:---------------------------------->', chat)

        if (chat?.projectId) {
          const project = await db.project.findUnique({
            where: { id: chat.projectId, userId: currentUser.id },
          })
          if (!project) {
            return new Response(
              JSON.stringify({ error: 'Project not found' }),
              {
                status: 404,
                headers: { 'Content-Type': 'application/json' },
              }
            )
          }
        }

        if (chat.projectId) {
          setupDockerContainerForProject({
            projectId: chat.projectId,
            onMessage: async (message) => {
              console.log('Setup container message:---------------------------------->', message)
              return Promise.resolve()
            },
          })
        }

        const tools = await getTools({
          projectId: chat.projectId ?? undefined,
        })
        console.log(
          'Tools for project:---------------------------------->',
          JSON.stringify(tools)
        )

        const messages = await db.message.findMany({
          where: {
            chatId: chat.id,
            userId: currentUser.id,
            deletedAt: null,
          },
          orderBy: {
            createdAt: 'asc',
          },
        })

        return new Response(JSON.stringify({ ...chat, messages }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Return chats for the user with optional project filtering
      const whereClause: any = { userId: currentUser.id }

      if (projectId) {
        // If projectId is provided, filter chats by that project
        whereClause.projectId = projectId
      } else {
        whereClause.projectId = null
      }

      const chats = await db.chat.findMany({
        where: whereClause,
        orderBy: {
          createdAt: 'desc',
        },
      })
      console.log('chats---------------------------------->', chats)
      return new Response(JSON.stringify(chats), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error fetching chat:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}
