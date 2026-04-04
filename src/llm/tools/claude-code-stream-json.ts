/**
 * Claude Code `--output-format=stream-json` NDJSON parsing and mapping to the
 * LangChain-style assistant payload shape (see doc/llm-hi-response.md).
 */

export interface LlmHiLikeResponse {
  id: string
  name: 'model'
  content: string
  tool_calls: Array<{
    id: string
    name: string
    args: Record<string, unknown>
    /** Filled when a `user` stream line carries `tool_result` for this id */
    output?: string
    is_error?: boolean
  }>
  usage_metadata: {
    input_tokens: number
    total_tokens: number
    output_tokens: number
    input_token_details: Record<string, unknown>
    output_token_details: Record<string, unknown>
  }
  tool_call_chunks: unknown[]
  additional_kwargs: {
    reasoning_content?: string
  }
  response_metadata: Record<string, unknown>
  invalid_tool_calls: unknown[]
}

export type ClaudeStreamEvent =
  | {
      kind: 'session'
      sessionId: string
      model?: string
      cwd?: string
      claudeCodeVersion?: string
      /** Built-in tool names from `system` init (Claude Code stream-json) */
      harnessTools?: string[]
    }
  | { kind: 'assistant_text'; text: string }
  | { kind: 'assistant_thinking'; text: string }
  | {
      kind: 'assistant_usage_patch'
      inputTokens: number
      outputTokens: number
    }
  | { kind: 'assistant_message_id'; messageId: string }
  | {
      kind: 'tool_use'
      id: string
      name: string
      input: Record<string, unknown>
    }
  | {
      kind: 'result'
      sessionId?: string
      /** Final assistant text from Claude; often duplicates streamed assistant lines */
      resultText?: string
      usage?: ClaudeResultUsage
      stopReason?: string
      isError?: boolean
      durationMs?: number
      durationApiMs?: number
      numTurns?: number
      totalCostUsd?: number
      model?: string
      modelUsage?: Record<string, unknown>
    }
  | {
      kind: 'tool_result'
      toolUseId: string
      content: string
      isError: boolean
    }

export interface ClaudeResultUsage {
  input_tokens?: number
  output_tokens?: number
  cache_read_input_tokens?: number
  cache_creation_input_tokens?: number
  cache_creation?: Record<string, unknown>
  server_tool_use?: Record<string, unknown>
  service_tier?: string
}

interface ClaudeContentBlock {
  type?: string
  text?: string
  thinking?: string
}

interface ClaudeAssistantMessage {
  id?: string
  type?: string
  role?: string
  model?: string
  content?: ClaudeContentBlock[]
  usage?: {
    input_tokens?: number
    output_tokens?: number
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function readString(r: Record<string, unknown>, k: string): string | undefined {
  const v = r[k]
  return typeof v === 'string' ? v : undefined
}

function readNumber(r: Record<string, unknown>, k: string): number | undefined {
  const v = r[k]
  return typeof v === 'number' && !Number.isNaN(v) ? v : undefined
}

function readBool(r: Record<string, unknown>, k: string): boolean | undefined {
  const v = r[k]
  return typeof v === 'boolean' ? v : undefined
}

/**
 * Parse one decoded NDJSON object from Claude Code stream-json output.
 * Returns null if the object is not a recognized Claude stream shape.
 */
export function parseClaudeCodeStreamObject(
  data: unknown
): ClaudeStreamEvent[] | null {
  if (!isRecord(data)) {
    return null
  }

  const type = data.type
  if (typeof type !== 'string') {
    return null
  }

  if (type === 'system') {
    const subtype = readString(data, 'subtype')
    if (subtype !== 'init') {
      return []
    }
    const sessionId = readString(data, 'session_id')
    if (!sessionId) {
      return []
    }
    const toolsRaw = data.tools
    const harnessTools =
      Array.isArray(toolsRaw) && toolsRaw.length > 0
        ? toolsRaw.filter((t): t is string => typeof t === 'string')
        : undefined
    const ev: ClaudeStreamEvent = {
      kind: 'session',
      sessionId,
      model: readString(data, 'model'),
      cwd: readString(data, 'cwd'),
      claudeCodeVersion: readString(data, 'claude_code_version'),
      ...(harnessTools && harnessTools.length > 0 ? { harnessTools } : {}),
    }
    return [ev]
  }

  if (type === 'assistant') {
    const message = data.message
    if (!isRecord(message)) {
      return null
    }
    const msg = message as unknown as ClaudeAssistantMessage
    const events: ClaudeStreamEvent[] = []
    const sessionId = readString(data, 'session_id')
    if (sessionId) {
      events.push({
        kind: 'session',
        sessionId,
        model: readString(message, 'model') ?? msg.model,
      })
    }

    const mid = readString(message, 'id')
    if (mid) {
      events.push({ kind: 'assistant_message_id', messageId: mid })
    }

    const blocks = Array.isArray(msg.content) ? msg.content : []
    for (const block of blocks) {
      if (!isRecord(block)) {
        continue
      }
      const b = block as ClaudeContentBlock
      if (b.type === 'text' && typeof b.text === 'string' && b.text.length > 0) {
        events.push({ kind: 'assistant_text', text: b.text })
      }
      if (
        b.type === 'thinking' &&
        typeof b.thinking === 'string' &&
        b.thinking.length > 0
      ) {
        events.push({ kind: 'assistant_thinking', text: b.thinking })
      }
      if (b.type === 'tool_use') {
        const tuBlock = block as Record<string, unknown>
        const tuId = readString(tuBlock, 'id')
        const tuName = readString(tuBlock, 'name')
        const tuInput = tuBlock.input
        if (tuId && tuName && isRecord(tuInput)) {
          events.push({
            kind: 'tool_use',
            id: tuId,
            name: tuName,
            input: tuInput,
          })
        }
      }
    }

    const u = msg.usage
    if (
      u &&
      typeof u.input_tokens === 'number' &&
      typeof u.output_tokens === 'number'
    ) {
      events.push({
        kind: 'assistant_usage_patch',
        inputTokens: u.input_tokens,
        outputTokens: u.output_tokens,
      })
    }

    return events.length > 0 ? events : null
  }

  if (type === 'user') {
    const message = data.message
    if (!isRecord(message)) {
      return null
    }
    const events: ClaudeStreamEvent[] = []
    const sessionId = readString(data, 'session_id')
    if (sessionId) {
      events.push({
        kind: 'session',
        sessionId,
        model: readString(message, 'model'),
      })
    }
    const blocks = Array.isArray(message.content) ? message.content : []
    for (const block of blocks) {
      if (!isRecord(block)) {
        continue
      }
      if (readString(block, 'type') !== 'tool_result') {
        continue
      }
      const toolUseId = readString(block, 'tool_use_id')
      if (!toolUseId) {
        continue
      }
      const rawContent = block.content
      const contentStr =
        typeof rawContent === 'string'
          ? rawContent
          : rawContent != null
            ? JSON.stringify(rawContent)
            : ''
      const isError = readBool(block, 'is_error') ?? false
      events.push({
        kind: 'tool_result',
        toolUseId,
        content: contentStr,
        isError,
      })
    }
    return events.length > 0 ? events : null
  }

  if (type === 'tool_use') {
    const tu = data.tool_use
    if (!isRecord(tu)) {
      return null
    }
    const id = readString(tu, 'id')
    const name = readString(tu, 'name')
    const input = tu.input
    if (!id || !name || !isRecord(input)) {
      return null
    }
    return [{ kind: 'tool_use', id, name, input }]
  }

  if (type === 'result' || type === 'complete') {
    const usage = data.usage
    let parsedUsage: ClaudeResultUsage | undefined
    if (isRecord(usage)) {
      parsedUsage = {
        input_tokens: readNumber(usage, 'input_tokens'),
        output_tokens: readNumber(usage, 'output_tokens'),
        cache_read_input_tokens: readNumber(usage, 'cache_read_input_tokens'),
        cache_creation_input_tokens: readNumber(
          usage,
          'cache_creation_input_tokens'
        ),
        cache_creation: isRecord(usage.cache_creation)
          ? usage.cache_creation
          : undefined,
        server_tool_use: isRecord(usage.server_tool_use)
          ? usage.server_tool_use
          : undefined,
        service_tier: readString(usage, 'service_tier'),
      }
    }
    return [
      {
        kind: 'result',
        sessionId: readString(data, 'session_id'),
        resultText: readString(data, 'result'),
        usage: parsedUsage,
        stopReason: readString(data, 'stop_reason'),
        isError: readBool(data, 'is_error'),
        durationMs: readNumber(data, 'duration_ms'),
        durationApiMs: readNumber(data, 'duration_api_ms'),
        numTurns: readNumber(data, 'num_turns'),
        totalCostUsd: readNumber(data, 'total_cost_usd'),
        model: readString(data, 'model'),
        modelUsage: isRecord(data.modelUsage)
          ? (data.modelUsage as Record<string, unknown>)
          : undefined,
      },
    ]
  }

  return null
}

/** Deep copy for persisting one assistant segment before resetting live state. */
export function snapshotLlmHiLikeState(state: LlmHiLikeResponse): LlmHiLikeResponse {
  return {
    id: state.id,
    name: state.name,
    content: state.content,
    tool_calls: state.tool_calls.map((t) => ({
      ...t,
      args: { ...t.args },
    })),
    usage_metadata: {
      ...state.usage_metadata,
      input_token_details: { ...state.usage_metadata.input_token_details },
      output_token_details: { ...state.usage_metadata.output_token_details },
    },
    tool_call_chunks: [...state.tool_call_chunks],
    additional_kwargs: { ...state.additional_kwargs },
    response_metadata: { ...state.response_metadata },
    invalid_tool_calls: [...state.invalid_tool_calls],
  }
}

/** Clear per-segment fields when Claude starts a new `message.id`; keep session metadata. */
export function resetLlmHiResponseSegmentFields(state: LlmHiLikeResponse): void {
  state.content = ''
  state.tool_calls = []
  state.additional_kwargs = {}
  state.tool_call_chunks = []
  state.invalid_tool_calls = []
  state.usage_metadata.input_tokens = 0
  state.usage_metadata.output_tokens = 0
  state.usage_metadata.total_tokens = 0
  state.usage_metadata.input_token_details = {}
  state.usage_metadata.output_token_details = {}
}

export function createEmptyLlmHiResponse(initialId: string): LlmHiLikeResponse {
  return {
    id: initialId,
    name: 'model',
    content: '',
    tool_calls: [],
    usage_metadata: {
      input_tokens: 0,
      total_tokens: 0,
      output_tokens: 0,
      input_token_details: {},
      output_token_details: {},
    },
    tool_call_chunks: [],
    additional_kwargs: {},
    response_metadata: {},
    invalid_tool_calls: [],
  }
}

function applyUsageToMetadata(
  state: LlmHiLikeResponse,
  inputTokens: number,
  outputTokens: number
): void {
  state.usage_metadata.input_tokens = inputTokens
  state.usage_metadata.output_tokens = outputTokens
  state.usage_metadata.total_tokens = inputTokens + outputTokens
}

function applyResultUsage(
  state: LlmHiLikeResponse,
  usage: ClaudeResultUsage | undefined
): void {
  if (!usage) {
    return
  }
  const input = usage.input_tokens ?? state.usage_metadata.input_tokens
  const output = usage.output_tokens ?? state.usage_metadata.output_tokens
  applyUsageToMetadata(state, input, output)

  const details: Record<string, unknown> = {
    ...state.usage_metadata.input_token_details,
  }
  if (usage.cache_read_input_tokens != null) {
    details.cache_read_input_tokens = usage.cache_read_input_tokens
  }
  if (usage.cache_creation_input_tokens != null) {
    details.cache_creation_input_tokens = usage.cache_creation_input_tokens
  }
  if (usage.cache_creation != null) {
    details.cache_creation = usage.cache_creation
  }
  if (usage.server_tool_use != null) {
    details.server_tool_use = usage.server_tool_use
  }
  if (usage.service_tier != null) {
    details.service_tier = usage.service_tier
  }
  state.usage_metadata.input_token_details = details
}

/**
 * Fold stream events into the persisted LLM-shaped object.
 */
export function applyClaudeStreamEvent(
  state: LlmHiLikeResponse,
  event: ClaudeStreamEvent
): void {
  switch (event.kind) {
    case 'assistant_message_id': {
      state.id = event.messageId
      return
    }
    case 'session': {
      state.response_metadata.session_id = event.sessionId
      if (event.model) {
        state.response_metadata.model = event.model
      }
      if (event.cwd) {
        state.response_metadata.cwd = event.cwd
      }
      if (event.claudeCodeVersion) {
        state.response_metadata.claude_code_version = event.claudeCodeVersion
      }
      if (event.harnessTools != null && event.harnessTools.length > 0) {
        state.response_metadata.harness_tools = event.harnessTools
      }
      if (state.id.startsWith('harness-pending-')) {
        state.id = `harness-${event.sessionId}`
      }
      return
    }
    case 'assistant_text': {
      state.content += event.text
      return
    }
    case 'assistant_thinking': {
      const prev = state.additional_kwargs.reasoning_content ?? ''
      state.additional_kwargs.reasoning_content =
        prev.length > 0 ? `${prev}\n${event.text}` : event.text
      return
    }
    case 'assistant_usage_patch': {
      applyUsageToMetadata(
        state,
        event.inputTokens,
        event.outputTokens
      )
      return
    }
    case 'tool_use': {
      const idx = state.tool_calls.findIndex((t) => t.id === event.id)
      const prev = idx >= 0 ? state.tool_calls[idx] : undefined
      const entry = {
        id: event.id,
        name: event.name,
        args: event.input,
        ...(prev?.output != null ? { output: prev.output } : {}),
        ...(prev?.is_error != null ? { is_error: prev.is_error } : {}),
      }
      if (idx >= 0) {
        state.tool_calls[idx] = entry
      } else {
        state.tool_calls.push(entry)
      }
      return
    }
    case 'tool_result': {
      const idx = state.tool_calls.findIndex((t) => t.id === event.toolUseId)
      if (idx >= 0) {
        const prev = state.tool_calls[idx]
        state.tool_calls[idx] = {
          ...prev,
          output: event.content,
          is_error: event.isError,
        }
      }
      return
    }
    case 'result': {
      if (
        event.resultText &&
        state.content.length === 0 &&
        state.tool_calls.length === 0
      ) {
        state.content = event.resultText
      }
      if (event.sessionId) {
        state.response_metadata.session_id = event.sessionId
      }
      if (event.model) {
        state.response_metadata.model = event.model
      }
      applyResultUsage(state, event.usage)
      state.response_metadata.done = true
      if (event.stopReason != null) {
        state.response_metadata.done_reason = event.stopReason
      }
      if (event.isError != null) {
        state.response_metadata.is_error = event.isError
      }
      if (event.durationMs != null) {
        state.response_metadata.duration_ms = event.durationMs
      }
      if (event.durationApiMs != null) {
        state.response_metadata.duration_api_ms = event.durationApiMs
      }
      if (event.numTurns != null) {
        state.response_metadata.num_turns = event.numTurns
      }
      if (event.totalCostUsd != null) {
        state.response_metadata.total_cost_usd = event.totalCostUsd
      }
      if (event.modelUsage != null) {
        state.response_metadata.model_usage = event.modelUsage
      }
      return
    }
  }
}

