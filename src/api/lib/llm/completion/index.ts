import {
  ChatCompletionMessageParam,
  ChatCompletionTool,
  ChatCompletionChunk,
} from 'openai/resources/chat'
import { getTools } from '@/api/lib/llm/tools'
import { createAnthropicCompletion } from '@/api/lib/llm/completion/anthropic'
import { createOpenAiCompletion } from '@/api/lib/llm/completion/openai'

export type CreateCompletionProps = {
  model: string
  systemPrompt?: string
  messages: Array<ChatCompletionMessageParam>
  max_tokens?: number
  temperature?: number
  projectId?: string
  tools?: Array<ChatCompletionTool>
  debug?: boolean | 0 | 1 | 2 | 3
  onMessage?: (props: { message: ChatCompletionMessageParam }) => Promise<void>
  onReasoning?: (props: {
    message: ChatCompletionMessageParam & {
      reasoning?: string
    }
  }) => Promise<void>
  onFinalMessage?: (props: {
    message: ChatCompletionMessageParam
  }) => Promise<void>
  onToolsCall?: (props: {
    tools: Array<ChatCompletionChunk.Choice.Delta.ToolCall>
  }) => Promise<void>
  abortSignal?: AbortSignal
}

export const createCompletion = async (props: CreateCompletionProps) => {
  if (props.debug) {
    console.debug('---------------------------------------------------------')
    console.debug('createCompletion -> model:', props.model)
    console.debug('---------------------------------------------------------')
  }
  if (props.model?.startsWith('claude-')) {
    return await createAnthropicCompletion(props)
  }
  return await createOpenAiCompletion(props)
}

export const createCompletionWithTools = async (
  props: CreateCompletionProps
) => {
  const tools = [
    ...(props.tools ?? []),
    ...(await getTools({
      projectId: props?.projectId,
    })),
  ]
  return await createCompletion({
    ...props,
    tools,
  })
}
