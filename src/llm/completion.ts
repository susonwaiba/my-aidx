import { toModelFeatures } from '@/lib/model-features'
import type { ProviderCredentials } from '@/llm/services/model-resolver'
import { toolErrorsMiddleware } from '@/llm/middlewares/tool-errors'
import { fallbackToolCallMiddleware } from '@/llm/middlewares/fallback-tool-call'
import { resolveModel } from '@/llm/models'
import { weatherTool } from '@/llm/tools/weather-tool'
import {
  AIMessageChunk,
  ToolMessage,
  BaseMessage,
} from '@langchain/core/messages'
import { BuiltInState, createAgent, UserInput } from 'langchain'
import { getWebBrowserTool } from '@/llm/tools/web-browser-tool'
import { getReadTool } from '@/llm/tools/read-tool'
import { getWriteTool } from '@/llm/tools/write-tool'
import { getBashTool } from '@/llm/tools/bash-tool'
import { getGlobTool } from '@/llm/tools/glob-tool'
import { getGrepTool } from '@/llm/tools/grep-tool'
import { ProjectType } from '@/lib/project-type'
import { calculatorTool } from '@/llm/tools/calculator-tool'
import { getToolTruncationMiddleware } from '@/llm/middlewares/tool-truncation'

/** Used by `createCompletion` for local tool access. CODE-type projects run the harness via `runCodeHarnessCompletion` in `chat-completion.ts` instead (session id lives on `Chat.harnessSessionId`). */
export interface ProjectInfo {
  type: string
  projectPath: string | null
}

export interface CreateCompletionProps extends UserInput {
  model: string
  provider?: string | null
  features?: string[]
  contextLength?: number | null
  credentials?: ProviderCredentials
  allowedTools?: string[]
  enableTools?: boolean
  verbose?: boolean
  systemPrompt?: string
  think?: boolean
  project?: ProjectInfo
  onMessage?: (val: AIMessageChunk) => Promise<void>
  onFinalMessage?: (state: BuiltInState['messages'][0]) => Promise<void>
  onToolMessage?: (state: BuiltInState['messages'][0]) => Promise<void>
  abortSignal?: AbortSignal
}

/** Narrow surface used for fallback tool execution (LangChain tools use richer invoke signatures). */
type InvokableTool = {
  name: string
  invoke: (input: unknown) => Promise<unknown>
}

const AGENT_RECURSION_LIMIT = 1000

function agentStreamOptions(
  isLocalProject: boolean,
  projectPath: string | null | undefined
): Record<string, unknown> {
  return {
    streamMode: ['updates', 'messages', 'custom'],
    recursionLimit: AGENT_RECURSION_LIMIT,
    ...(isLocalProject && { state: { projectPath } }),
  }
}

type FallbackToolCallShape = {
  id: string
  name: string
  args?: Record<string, unknown>
  arguments?: Record<string, unknown>
}

type ToolUpdateMessage = {
  id?: string
  content?: unknown
  status?: string
  lc_kwargs?: { status?: string }
}

type ModelRequestAiMessage = BaseMessage & {
  name?: string
  additional_kwargs?: Record<string, unknown>
  tool_calls?: FallbackToolCallShape[]
}

function meaningfulToolContent(content: unknown): boolean {
  if (typeof content === 'string') {
    return content.trim().length > 0
  }
  if (!Array.isArray(content)) {
    return false
  }
  return content.some((block: unknown) => {
    if (typeof block === 'string') {
      return block.trim().length > 0
    }
    if (block && typeof block === 'object' && 'text' in block) {
      const text = (block as { text?: unknown }).text
      return typeof text === 'string' && text.trim().length > 0
    }
    return false
  })
}

function toEnhancedAIMessageChunk(msg: BaseMessage): AIMessageChunk {
  const extra =
    'additional_kwargs' in msg && msg.additional_kwargs
      ? (msg.additional_kwargs as Record<string, unknown>)
      : {}
  return new AIMessageChunk({
    ...msg,
    additional_kwargs: { ...extra },
  })
}

function normalizeFallbackToolCall(tc: FallbackToolCallShape): {
  id: string
  name: string
  arguments: Record<string, unknown>
} {
  return {
    id: tc.id,
    name: tc.name,
    arguments: tc.args ?? tc.arguments ?? {},
  }
}

async function invokeFallbackTool(
  toolMap: Map<string, InvokableTool>,
  toolCall: { id: string; name: string; arguments: Record<string, unknown> },
  onToolMessage: CreateCompletionProps['onToolMessage']
): Promise<ToolMessage> {
  const tool = toolMap.get(toolCall.name)

  if (!tool) {
    const message = new ToolMessage({
      tool_call_id: toolCall.id,
      content: `Error: Tool "${toolCall.name}" not found`,
      status: 'error',
    })
    if (onToolMessage) {
      await onToolMessage(message)
    }
    return message
  }

  try {
    const result = await tool.invoke(toolCall.arguments as unknown)
    const content = typeof result === 'string' ? result : JSON.stringify(result)
    const message = new ToolMessage({
      tool_call_id: toolCall.id,
      content,
      status: 'success',
    })
    if (onToolMessage) {
      await onToolMessage(message)
    }
    return message
  } catch (error) {
    const errorText = `Error executing tool: ${error instanceof Error ? error.message : String(error)}`
    const message = new ToolMessage({
      tool_call_id: toolCall.id,
      content: errorText,
      status: 'error',
    })
    if (onToolMessage) {
      await onToolMessage(message)
    }
    return message
  }
}

async function emitToolUpdateIfNeeded(
  msg: ToolUpdateMessage | undefined,
  onToolMessage: CreateCompletionProps['onToolMessage']
): Promise<void> {
  if (!onToolMessage || !msg?.id || !meaningfulToolContent(msg.content)) {
    return
  }
  const statusRaw = msg.lc_kwargs?.status ?? msg.status
  const status =
    statusRaw === 'error' || statusRaw === 'success' ? statusRaw : undefined
  const content =
    typeof msg.content === 'string'
      ? msg.content
      : msg.content !== undefined
        ? JSON.stringify(msg.content)
        : ''
  await onToolMessage(
    new ToolMessage({
      ...msg,
      tool_call_id: msg.id,
      content,
      status,
    } as ConstructorParameters<typeof ToolMessage>[0])
  )
}

type AgentWithStream = {
  stream: (
    input: { messages: BaseMessage[] },
    options: Record<string, unknown>
  ) => Promise<AsyncIterable<unknown>>
}

async function handleModelRequestMessage(
  msg: ModelRequestAiMessage | undefined,
  props: CreateCompletionProps,
  agent: AgentWithStream,
  toolMap: Map<string, InvokableTool>,
  isLocalProject: boolean
): Promise<void> {
  if (!props.onFinalMessage || !msg || msg.name !== 'model') {
    return
  }

  const enhanced = toEnhancedAIMessageChunk(msg)
  await props.onFinalMessage(enhanced)

  const additional = msg.additional_kwargs ?? {}
  const isFallback = additional._fallbackToolCalls === true
  const toolCalls = msg.tool_calls

  if (!isFallback || !toolCalls?.length) {
    return
  }

  const toolMessages: ToolMessage[] = []
  for (const tc of toolCalls) {
    const normalized = normalizeFallbackToolCall(tc)
    toolMessages.push(
      await invokeFallbackTool(toolMap, normalized, props.onToolMessage)
    )
  }

  const continuationMessages: BaseMessage[] = [
    ...((props.messages as BaseMessage[]) || []),
    new AIMessageChunk({
      ...(msg as unknown as AIMessageChunk),
      additional_kwargs: additional,
    }),
    ...toolMessages,
  ]

  const continuationStream = await agent.stream(
    { messages: continuationMessages },
    agentStreamOptions(isLocalProject, props.project?.projectPath)
  )

  for await (const raw of continuationStream) {
    const contChunk = raw as unknown as [string, unknown]
    if (
      contChunk[0] === 'messages' &&
      contChunk[1] &&
      Array.isArray(contChunk[1]) &&
      contChunk[1][0] &&
      (contChunk[1][0] as { type?: string }).type === 'ai'
    ) {
      const contMsg = contChunk[1][0] as BaseMessage
      if (props.onMessage) {
        await props.onMessage(toEnhancedAIMessageChunk(contMsg))
      }
      continue
    }

    if (contChunk[0] !== 'updates' || !contChunk[1]) {
      continue
    }

    const update = contChunk[1] as {
      tools?: { messages?: ToolUpdateMessage[] }
      model_request?: { messages?: ModelRequestAiMessage[] }
    }

    if (update.tools?.messages?.[0]) {
      await emitToolUpdateIfNeeded(
        update.tools.messages[0],
        props.onToolMessage
      )
      continue
    }

    const finalMsg = update.model_request?.messages?.[0]
    if (props.onFinalMessage && finalMsg && finalMsg.name === 'model') {
      await props.onFinalMessage(toEnhancedAIMessageChunk(finalMsg))
    }
  }
}

export const createCompletion = async (
  props: CreateCompletionProps
): Promise<void> => {
  const baseModel = resolveModel({
    model: props.model,
    provider: props.provider,
    credentials: props.credentials,
    features: props.features,
    contextLength: props.contextLength,
    verbose: props.verbose,
    abortSignal: props.abortSignal,
    think: props.think,
  })

  const isLocalProject =
    (props.project?.type === ProjectType.LOCAL ||
      props.project?.type === ProjectType.CODE) &&
    Boolean(props.project?.projectPath)

  const projectPath = props.project?.projectPath

  const localTools =
    isLocalProject && projectPath
      ? [
          getBashTool({ projectPath }),
          getGlobTool({ projectPath }),
          getGrepTool({ projectPath }),
          getReadTool({ projectPath }),
          getWriteTool({ projectPath }),
        ]
      : []

  const canUseTools =
    toModelFeatures(props.features ?? []).tools && props.enableTools !== false

  const webTools = [
    calculatorTool,
    weatherTool,
    getWebBrowserTool({
      model: props.model,
      provider: props.provider,
      credentials: props.credentials,
      features: props.features,
      contextLength: props.contextLength,
      verbose: props.verbose,
      abortSignal: props.abortSignal,
    }),
  ]
  const allowed = props.allowedTools
  const selectedWebTools = allowed
    ? webTools.filter((tool) => {
        const aliases =
          tool.name === 'web_browser' ? ['web_browser', 'search'] : [tool.name]
        return aliases.some((name) => allowed.includes(name))
      })
    : webTools

  const tools =
    canUseTools && selectedWebTools.length > 0
      ? [...selectedWebTools, ...localTools]
      : localTools.length > 0
        ? localTools
        : undefined

  const toolMap = new Map<string, InvokableTool>()
  if (tools) {
    for (const t of tools) {
      toolMap.set(t.name, t as InvokableTool)
    }
    const bashTool = toolMap.get('Bash')
    if (bashTool) {
      toolMap.set('execute_terminal', bashTool)
    }
  }

  const agent = createAgent({
    model: baseModel,
    systemPrompt: props.systemPrompt,
    tools,
    middleware: [
      fallbackToolCallMiddleware,
      getToolTruncationMiddleware(100),
      toolErrorsMiddleware,
    ],
    signal: props.abortSignal,
  })

  const stream = await agent.stream(
    {
      messages: props?.messages,
    },
    agentStreamOptions(isLocalProject, projectPath)
  )

  for await (const raw of stream) {
    const chunk = raw as unknown as [string, unknown]
    if (
      chunk[0] === 'messages' &&
      chunk[1] &&
      Array.isArray(chunk[1]) &&
      chunk[1][0] &&
      (chunk[1][0] as { type?: string }).type === 'ai' &&
      chunk[1][1] &&
      typeof chunk[1][1] === 'object' &&
      (chunk[1][1] as { langgraph_node?: string }).langgraph_node ===
        'model_request'
    ) {
      const msg = chunk[1][0] as BaseMessage
      if (props.onMessage) {
        await props.onMessage(toEnhancedAIMessageChunk(msg))
      }
      continue
    }

    if (chunk[0] !== 'updates' || !chunk[1]) {
      continue
    }

    const update = chunk[1] as {
      tools?: { messages?: ToolUpdateMessage[] }
      model_request?: { messages?: ModelRequestAiMessage[] }
    }

    if (update.tools?.messages?.[0]) {
      await emitToolUpdateIfNeeded(
        update.tools.messages[0],
        props.onToolMessage
      )
      continue
    }

    await handleModelRequestMessage(
      update.model_request?.messages?.[0],
      props,
      agent as AgentWithStream,
      toolMap,
      isLocalProject
    )
  }
}
