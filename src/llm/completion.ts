import { LLM_CONFIGS } from '@/lib/llmConfig'
import { toolErrorsMiddleware } from '@/llm/middlewares/tool-errors'
import { resolveModel } from '@/llm/models'
import { weatherTool } from '@/llm/tools/weather-tool'
import { AIMessageChunk, ToolMessage } from '@langchain/core/messages'
import { BuiltInState, createAgent, UserInput } from 'langchain'
import { getWebBrowserTool } from '@/llm/tools/web-browser-tool'
import { getReadFileTool } from '@/llm/tools/file-read-tool'
import { getWriteFileTool } from '@/llm/tools/file-write-tool'
import { getExecuteTerminalCommand } from '@/llm/tools/terminal'
import { ProjectType } from '@/lib/project-type'
import { calculatorTool } from '@/llm/tools/calculator-tool'
import {
  getFallbackToolCalls,
  FALLBACK_TOOL_CALL_PATTERN,
} from '@/llm/fallback-tool-call'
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

function processFallbackToolCalls(msg: AIMessageChunk): {
  responseJson: Record<string, unknown>
  cleanedContent: string
  cleanedReasoning: string
  hasFallback: boolean
} {
  let contentStr = ''
  if (typeof msg.content === 'string') {
    contentStr = msg.content
  } else if (Array.isArray(msg.content)) {
    contentStr = msg.content
      .map((c) => (typeof c === 'string' ? c : (c as any).text || ''))
      .join('')
  }

  const msgAny = msg as any
  const reasoningContent = msgAny.additional_kwargs?.reasoning_content || ''
  const combinedContent = contentStr + reasoningContent

  const fallbackToolCalls = getFallbackToolCalls(combinedContent)
  const hasStructuredToolCalls =
    msgAny.tool_calls && msgAny.tool_calls.length > 0
  const hasFallback = fallbackToolCalls.length > 0 && !hasStructuredToolCalls

  const responseJson: Record<string, unknown> = {
    ...msg._printableFields,
  }

  if (hasFallback) {
    responseJson.tool_calls = fallbackToolCalls
    responseJson._fallbackToolCalls = true
  }

  let cleanedContent = contentStr
  let cleanedReasoning = reasoningContent

  if (hasFallback) {
    cleanedContent = contentStr.replace(FALLBACK_TOOL_CALL_PATTERN, '').trim()
    cleanedReasoning = reasoningContent
      .replace(FALLBACK_TOOL_CALL_PATTERN, '')
      .trim()
  }

  return { responseJson, cleanedContent, cleanedReasoning, hasFallback }
}

export const createCompletion = async (props: CreateCompletionProps) => {
  const model = resolveModel({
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

  const agent = createAgent({
    model,
    systemPrompt: props.systemPrompt,
    tools,
    middleware: [getToolTruncationMiddleware(8), toolErrorsMiddleware],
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
          const baseMsg = new AIMessageChunk({ ...msg })
          const {
            responseJson,
            cleanedContent,
            cleanedReasoning,
            hasFallback,
          } = processFallbackToolCalls(baseMsg)

          const toolCalls = responseJson.tool_calls as
            | Array<{
                id: string
                name: string
                arguments: Record<string, unknown>
              }>
            | undefined

          const isFallback =
            (responseJson._fallbackToolCalls as boolean) ?? false

          const msgAny = msg as any
          const enhancedMsg = new AIMessageChunk({
            ...msg,
            content: hasFallback ? cleanedContent : msg.content,
            additional_kwargs: {
              ...msgAny.additional_kwargs,
              reasoning_content: hasFallback
                ? cleanedReasoning
                : msgAny.additional_kwargs?.reasoning_content,
              _fallbackToolCalls: isFallback,
            },
            tool_calls: toolCalls?.map((tc) => ({
              ...tc,
              args: tc.arguments,
            })),
          })

          await props.onMessage(enhancedMsg)
        }
      }
    } else if (chunk[0] === 'updates') {
      if (chunk[1]) {
        if (chunk[1]?.tools?.messages && chunk[1]?.tools?.messages[0]) {
          const msg = chunk[1]?.tools?.messages[0]
          if (props.onToolMessage && msg && msg.id) {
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
            const finalMsg = new AIMessageChunk({ ...msg })
            const {
              responseJson,
              cleanedContent,
              cleanedReasoning,
              hasFallback,
            } = processFallbackToolCalls(finalMsg)

            const toolCalls = responseJson.tool_calls as
              | Array<{
                  id: string
                  name: string
                  arguments: Record<string, unknown>
                }>
              | undefined

            const isFallback =
              (responseJson._fallbackToolCalls as boolean) ?? false

            const msgAny = msg as any
            const enhancedMsg = new AIMessageChunk({
              ...msg,
              content: hasFallback ? cleanedContent : msg.content,
              additional_kwargs: {
                ...msgAny.additional_kwargs,
                reasoning_content: hasFallback
                  ? cleanedReasoning
                  : msgAny.additional_kwargs?.reasoning_content,
                _fallbackToolCalls: isFallback,
              },
              tool_calls: toolCalls?.map((tc) => ({
                ...tc,
                args: tc.arguments,
              })),
            })

            await props.onFinalMessage(enhancedMsg)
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
