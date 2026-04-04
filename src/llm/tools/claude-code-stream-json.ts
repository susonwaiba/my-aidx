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
    const ev: ClaudeStreamEvent = {
      kind: 'session',
      sessionId,
      model: readString(data, 'model'),
      cwd: readString(data, 'cwd'),
      claudeCodeVersion: readString(data, 'claude_code_version'),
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

    const mid = readString(message, 'id')
    if (mid) {
      events.push({ kind: 'assistant_message_id', messageId: mid })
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
      const entry = {
        id: event.id,
        name: event.name,
        args: event.input,
      }
      if (idx >= 0) {
        state.tool_calls[idx] = entry
      } else {
        state.tool_calls.push(entry)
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

