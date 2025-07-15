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
          userId: chat.userId,
          projectId: chat.projectId,
          chatId: chat.id,
          content: message,
          role: 'user',
          model: model,
          tokenUsage: userTokenUsage,
        },
      })

      try {
        const stream = new ReadableStream({
          async start(controller) {
            const encoder = new TextEncoder()

            try {
              if (!chatId) {
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({ type: 'newChat', chat })}\n\n`
                  )
                )
              }
              if (userMessage) {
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
              let loopCounter2 = 1
              while (loopCounter > 0) {
                console.log('Current -> loopCounter2:', loopCounter2)
                // Get chat history to provide context
                const messages =
                  (await db.message.findMany({ where: { chatId: chat.id } })) ||
                  []
                const formattedMessages: ChatCompletionMessageParam[] =
                  mapMessagesChatCompletion(messages)

                let finalToolCalls: Array<ChatCompletionChunk.Choice.Delta.ToolCall> =
                  []
                await createCompletion({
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
                    finalToolCalls = tools
                    console.log('Tools called:', tools)
                  },
                  onFinalMessage: async ({ message }) => {
                    const content = message?.content?.toString() ?? ''
                    // Calculate token usage for assistant message
                    const assistantTokenUsage = calculateTokenUsage(content)
                    const aiMessage = await db.message.create({
                      data: {
                        userId: chat.userId,
                        projectId: chat.projectId,
                        chatId: chat.id,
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
                })

                if (finalToolCalls?.length) {
                  for (const callIndex in finalToolCalls) {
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
                          projectId: chat.projectId ?? undefined,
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
                      if (chat) {
                        const rawResponseJson = JSON.stringify({
                          toolCall,
                        })
                        // Calculate token usage for tool message
                        const toolTokenUsage = calculateTokenUsage(toolMessage)
                        await db.message.create({
                          data: {
                            userId: chat.userId,
                            projectId: chat.projectId,
                            chatId: chat.id,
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
                      }
                    }
                  }

                  // Lets 2nd iteration to run
                  loopCounter++
                }
                loopCounter--
                loopCounter2++
              }

              controller.enqueue(encoder.encode(`data: {"type": "end"}\n\n`))
            } catch (error) {
              controller.error(error)
            } finally {
              controller.close()
            }
          },
        })

        return new Response(stream, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
          },
        })
      } catch (error) {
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

  async GET(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)

      const { searchParams } = new URL(req.url)
      const chatId = searchParams.get('chatId')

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

        const tools = await getTools({
          projectId: chat.projectId ?? undefined,
        })
        console.log(
          'Tools for project:---------------------------------->',
          JSON.stringify(tools)
        )

        const messages = await db.message.findMany({
          where: { chatId: chat.id, userId: currentUser.id },
        })

        return new Response(JSON.stringify({ ...chat, messages }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Return all chats for the user
      const chats = await db.chat.findMany({
        where: { userId: currentUser.id },
        orderBy: {
          createdAt: 'desc',
        }
      })
      console.log("chats---------------------------------->", chats)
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
