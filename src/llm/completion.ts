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
    middleware: [toolErrorsMiddleware],
    signal: props.abortSignal,
  })

  const stream = await agent.stream(
    {
      messages: props?.messages,
    },
    {
      streamMode: ['updates', 'messages', 'custom'],
      ...(isLocalProject && {
        state: { projectPath: props.project?.projectPath },
      }),
    }
  )

  for await (const chunk of stream) {
    if (chunk[0] === 'messages') {
      // console.log('chunk -> messages -->', JSON.stringify(chunk))
      if (
        chunk[1] &&
        chunk[1][0] &&
        chunk[1][0].type === 'ai' &&
        chunk[1][1].langgraph_node === 'model_request'
      ) {
        const msg = chunk[1][0]
        if (props?.onMessage && msg) {
          await props.onMessage(new AIMessageChunk({ ...msg }))
        }
      }
    } else if (chunk[0] === 'updates') {
      // console.log('chunk -> updates -->', JSON.stringify(chunk))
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
            await props.onFinalMessage(msg)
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
