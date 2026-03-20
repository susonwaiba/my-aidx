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
import { ProjectType } from '@/lib/project-type'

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
      }

      // Calculate token usage for user message
      const userTokenUsage = calculateTokenUsage(message)

      // Save user message
      await db.message.create({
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
        let projectForChat = null as {
          systemPrompt: string | null
          type: ProjectType
        } | null
        if (chat!.projectId) {
          projectForChat = await db.project.findUnique({
            where: { id: chat!.projectId },
            select: { systemPrompt: true, type: true },
          })
        }

        let systemPrompt = systemPromptHelpfulAssistant
        if (chat!.projectId && projectForChat) {
          if (projectForChat.type === ProjectType.DEFAULT) {
            systemPrompt =
              projectForChat.systemPrompt &&
              projectForChat.systemPrompt.trim() !== ''
                ? projectForChat.systemPrompt
                : systemPromptHelpfulAssistant
          } else if (
            projectForChat.systemPrompt &&
            projectForChat.systemPrompt.trim() !== ''
          ) {
            systemPrompt = projectForChat.systemPrompt
          } else {
            systemPrompt = systemPromptCodingAgent
          }
        }

        let loopCounter = 1
        let loopCounter2 = 1
        while (loopCounter > 0) {
          if (abortController.signal.aborted) {
            console.log('Generation cancelled')
            return new Response(
              JSON.stringify({ message: 'Generation cancelled' }),
              {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
              }
            )
          }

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
            if (abortController.signal.aborted) {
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
              debug: false,
              tools: chat!.projectId
                ? await getTools({
                    projectId: chat!.projectId ?? undefined,
                    projectType: projectForChat?.type,
                  })
                : [],
              onMessage: async ({ message }) => {
                if (checkCompletionCancellation()) return
                console.log('Streaming message to client:', message)
              },
              onToolsCall: async ({ tools }) => {
                if (checkCompletionCancellation()) return
                finalToolCalls = tools
                console.log('Tools called:', tools)
              },
              onFinalMessage: async ({ message }) => {
                let content = message?.content?.toString() ?? ''
                if (abortController.signal.aborted) {
                  content += '\n\n-- Cancelled by user'
                }
                // Calculate token usage for assistant message
                const assistantTokenUsage = calculateTokenUsage(content)
                await db.message.create({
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
              },
              abortSignal: completionAbortController.signal,
            })
          } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') {
              console.log('Completion was cancelled')
              return new Response(
                JSON.stringify({ message: 'Generation cancelled' }),
                {
                  status: 200,
                  headers: { 'Content-Type': 'application/json' },
                }
              )
            }
            throw error
          }

          if (finalToolCalls?.length && !abortController.signal.aborted) {
            for (const callIndex in finalToolCalls) {
              if (abortController.signal.aborted) break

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
                    projectType: projectForChat?.type,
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

                // Lets 2nd iteration to run
                loopCounter++
                loopCounter2++
              }
            }
          }

          loopCounter--
          loopCounter2++
        }

        console.log('End of generation')
        return new Response(
          JSON.stringify({ message: 'Generation completed' }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        )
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

        let projectForGet = null as { type: ProjectType } | null
        if (chat?.projectId) {
          projectForGet = await db.project.findUnique({
            where: { id: chat.projectId, userId: currentUser.id },
            select: { type: true },
          })
          if (!projectForGet) {
            return new Response(
              JSON.stringify({ error: 'Project not found' }),
              {
                status: 404,
                headers: { 'Content-Type': 'application/json' },
              }
            )
          }
        }

        if (
          chat.projectId &&
          projectForGet?.type === ProjectType.DOCKER_CONTAINER_NEXTJS
        ) {
          setupDockerContainerForProject({
            userId: chat.userId,
            projectId: chat.projectId,
            onMessage: async (message) => {
              console.log(
                'Setup container message:---------------------------------->',
                message
              )
              return Promise.resolve()
            },
          })
        }

        const tools = await getTools({
          projectId: chat.projectId ?? undefined,
          projectType: projectForGet?.type,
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
