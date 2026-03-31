import { LLM_CONFIGS } from '@/lib/llmConfig'
import { toolErrorsMiddleware } from '@/llm/middlewares/tool-errors'
import { fallbackToolCallMiddleware } from '@/llm/middlewares/fallback-tool-call'
import { resolveModel } from '@/llm/models'
import { weatherTool } from '@/llm/tools/weather-tool'
import {
  AIMessageChunk,
  ToolMessage,
  BaseMessage,
  HumanMessage,
} from '@langchain/core/messages'
import { BuiltInState, createAgent, UserInput } from 'langchain'
import { getWebBrowserTool } from '@/llm/tools/web-browser-tool'
import { getReadFileTool } from '@/llm/tools/file-read-tool'
import { getWriteFileTool } from '@/llm/tools/file-write-tool'
import { getExecuteTerminalCommand } from '@/llm/tools/terminal'
import { ProjectType } from '@/lib/project-type'
import { calculatorTool } from '@/llm/tools/calculator-tool'
import { getToolTruncationMiddleware } from '@/llm/middlewares/tool-truncation'

export interface ProjectInfo {
  type: string
  projectPath: string | null
}

export interface CreateCompletionProps extends UserInput {
  model?: string
  verbose?: boolean
  systemPrompt?: string
  think?: boolean
  project?: ProjectInfo
  onMessage?: (val: AIMessageChunk) => Promise<void>
  onFinalMessage?: (state: BuiltInState['messages'][0]) => Promise<void>
  onToolMessage?: (state: BuiltInState['messages'][0]) => Promise<void>
  abortSignal?: AbortSignal
}

export const createCompletion = async (props: CreateCompletionProps) => {
  const baseModel = resolveModel({
    model: props.model,
    verbose: props.verbose,
    abortSignal: props.abortSignal,
    think: props.think,
  })

  const isLocalProject =
    props.project?.type === ProjectType.LOCAL && props.project?.projectPath

  const localTools =
    isLocalProject && props.project?.projectPath
      ? [
          getReadFileTool({
            projectPath: props.project.projectPath,
          }),
          getWriteFileTool({
            projectPath: props.project?.projectPath,
          }),
          getExecuteTerminalCommand({
            projectPath: props.project?.projectPath,
          }),
        ]
      : []

  const tools =
    props.model && LLM_CONFIGS[props.model]?.features?.tools
      ? [
          calculatorTool,
          weatherTool,
          getWebBrowserTool({
            model: props.model,
            verbose: props.verbose,
            abortSignal: props.abortSignal,
          }),
          ...localTools,
        ]
      : localTools.length > 0
        ? localTools
        : undefined

  const toolMap = new Map<string, any>()
  if (tools) {
    for (const t of tools) {
      toolMap.set(t.name, t)
    }
  }

  async function executeFallbackToolAndCallOnToolMessage(toolCall: {
    id: string
    name: string
    arguments: Record<string, unknown>
  }): Promise<void> {
    console.log(
      '[FallbackTool] Executing tool:',
      toolCall.name,
      'with id:',
      toolCall.id
    )
    console.log('[FallbackTool] Available tools:', Array.from(toolMap.keys()))

    const tool = toolMap.get(toolCall.name)
    console.log('[FallbackTool] Found tool:', tool?.name || 'NOT FOUND')

    if (!tool) {
      if (props.onToolMessage) {
        console.log(
          '[FallbackTool] Tool not found, sending error message for:',
          toolCall.name
        )
        await props.onToolMessage(
          new ToolMessage({
            tool_call_id: toolCall.id,
            content: `Error: Tool "${toolCall.name}" not found`,
            status: 'error',
          })
        )
      }
      return
    }

    try {
      console.log(
        '[FallbackTool] Invoking tool with args:',
        JSON.stringify(toolCall.arguments ?? {}).substring(0, 200)
      )
      const result = await tool.invoke(toolCall.arguments)
      console.log(
        '[FallbackTool] Tool result:',
        String(result).substring(0, 200)
      )
      if (props.onToolMessage) {
        await props.onToolMessage(
          new ToolMessage({
            tool_call_id: toolCall.id,
            content:
              typeof result === 'string' ? result : JSON.stringify(result),
            status: 'success',
          })
        )
      }
    } catch (error) {
      console.log('[FallbackTool] Tool execution error:', error)
      if (props.onToolMessage) {
        await props.onToolMessage(
          new ToolMessage({
            tool_call_id: toolCall.id,
            content: `Error executing tool: ${error instanceof Error ? error.message : String(error)}`,
            status: 'error',
          })
        )
      }
    }
  }

  const agent = createAgent({
    model: baseModel,
    systemPrompt: props.systemPrompt,
    tools,
    middleware: [
      fallbackToolCallMiddleware,
      getToolTruncationMiddleware(8),
      toolErrorsMiddleware,
    ],
    signal: props.abortSignal,
  })

  const stream = await agent.stream(
    {
      messages: props?.messages,
    },
    {
      streamMode: ['updates', 'messages', 'custom'],
      recursionLimit: 1000,
      ...(isLocalProject && {
        state: { projectPath: props.project?.projectPath },
      }),
    }
  )

  for await (const chunk of stream) {
    if (chunk[0] === 'messages') {
      if (
        chunk[1] &&
        chunk[1][0] &&
        chunk[1][0].type === 'ai' &&
        chunk[1][1].langgraph_node === 'model_request'
      ) {
        const msg = chunk[1][0]
        if (props?.onMessage && msg) {
          const msgAny = msg as any
          const enhancedMsg = new AIMessageChunk({
            ...msg,
            additional_kwargs: {
              ...msgAny.additional_kwargs,
            },
          })

          await props.onMessage(enhancedMsg)
        }
      }
    } else if (chunk[0] === 'updates') {
      if (chunk[1]) {
        if (chunk[1]?.tools?.messages && chunk[1]?.tools?.messages[0]) {
          const msg = chunk[1]?.tools?.messages[0]
          const msgContent = msg?.content
          const hasContent =
            typeof msgContent === 'string'
              ? msgContent.trim().length > 0
              : Array.isArray(msgContent)
                ? msgContent.some((c: any) =>
                    typeof c === 'string'
                      ? c.trim().length > 0
                      : c?.text?.trim?.()?.length > 0
                  )
                : false
          if (props.onToolMessage && msg && msg.id && hasContent) {
            await props.onToolMessage(
              new ToolMessage({
                ...msg,
                tool_call_id: msg.id,
                status: msg.lc_kwargs.status,
              })
            )
          }
        } else if (
          chunk[1]?.model_request?.messages &&
          chunk[1]?.model_request?.messages[0]
        ) {
          const msg = chunk[1]?.model_request?.messages[0]
          if (props.onFinalMessage && msg && msg.name === 'model') {
            const msgAny = msg as any
            const enhancedMsg = new AIMessageChunk({
              ...msg,
              additional_kwargs: {
                ...msgAny.additional_kwargs,
              },
            })

            await props.onFinalMessage(enhancedMsg)

            const isFallback =
              msgAny.additional_kwargs?._fallbackToolCalls === true
            console.log(
              '[FallbackTool] isFallback:',
              isFallback,
              'tool_calls:',
              msgAny.tool_calls
            )
            const toolCalls = msgAny.tool_calls as
              | Array<{
                  id: string
                  name: string
                  args?: Record<string, unknown>
                  arguments?: Record<string, unknown>
                }>
              | undefined
            console.log('[FallbackTool] Parsed toolCalls:', toolCalls)

            if (isFallback && toolCalls && toolCalls.length > 0) {
              for (const tc of toolCalls) {
                const normalizedToolCall = {
                  id: tc.id,
                  name: tc.name,
                  arguments: tc.args ?? tc.arguments ?? {},
                }
                await executeFallbackToolAndCallOnToolMessage(
                  normalizedToolCall
                )
              }

              const { _fallbackToolCalls: _, ...cleanedAdditional_kwargs } =
                msgAny.additional_kwargs || {}
              const cleanedMsg = new AIMessageChunk({
                ...msg,
                additional_kwargs: cleanedAdditional_kwargs,
              })
              await props.onFinalMessage(cleanedMsg)
            }
          } else {
            console.log('chunk->skipped->code->1->', msg)
          }
        }
      }
    } else if (chunk[0] === 'custom') {
      console.log('chunk -> custom ->', JSON.stringify(chunk))
    } else if (chunk[0] === 'values') {
      console.log('chunk -> values ->', JSON.stringify(chunk))
    }
  }
}
