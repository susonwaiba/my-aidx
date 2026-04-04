/**
 * Cursor Agent CLI `--print --output-format=stream-json` NDJSON (see
 * doc/cursor-agent-hi-console.md, doc/cursor-agent-help.md).
 *
 * Emits the same `ClaudeStreamEvent` union as Claude Code so we reuse
 * `applyClaudeStreamEvent` / `dispatchClaudeEvents` without mixing parsers.
 */

import type {
  ClaudeResultUsage,
  ClaudeStreamEvent,
} from '@/llm/tools/claude-code-stream-json'
import { parseCursorAgentToolCall } from '@/llm/tools/cursor-agent-tool-call'

interface CursorContentBlock {
  type?: string
  text?: string
  thinking?: string
}

interface CursorAssistantMessage {
  id?: string
  role?: string
  model?: string
  content?: CursorContentBlock[]
  usage?: Record<string, unknown>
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

/** Cursor `usage` objects use camelCase; normalize to ClaudeResultUsage. */
function parseCursorUsageRecord(usage: Record<string, unknown>): ClaudeResultUsage {
  return {
    input_tokens:
      readNumber(usage, 'input_tokens') ?? readNumber(usage, 'inputTokens'),
    output_tokens:
      readNumber(usage, 'output_tokens') ?? readNumber(usage, 'outputTokens'),
    cache_read_input_tokens:
      readNumber(usage, 'cache_read_input_tokens') ??
      readNumber(usage, 'cacheReadTokens'),
    cache_creation_input_tokens:
      readNumber(usage, 'cache_creation_input_tokens') ??
      readNumber(usage, 'cacheWriteTokens'),
    cache_creation: isRecord(usage.cache_creation)
      ? usage.cache_creation
      : undefined,
    server_tool_use: isRecord(usage.server_tool_use)
      ? usage.server_tool_use
      : undefined,
    service_tier: readString(usage, 'service_tier'),
  }
}

export interface ParseCursorAgentStreamOptions {
  /**
   * Plain assistant text already folded from earlier NDJSON lines (same CLI turn).
   * Cursor sends `--stream-partial-output` deltas, then a final `assistant` line that
   * repeats the full answer (doc/cursor-agent-hi-console.md); matching replays are dropped.
   */
  priorAssistantPlainText?: string
}

const CURSOR_SYNTHETIC_ASSIST_PREFIX = 'cursor-assist-'

interface CursorAgentSegmentState {
  assistSegmentCounter: number
  /** After a tool result, the next assistant deltas belong to a new DB row (see Gemini parser). */
  needsAssistantSegmentOpener: boolean
}

function injectSyntheticAssistantSegmentIds(
  events: ClaudeStreamEvent[],
  state: CursorAgentSegmentState
): ClaudeStreamEvent[] {
  const hasNaturalAssistantMessageId = events.some(
    (e) => e.kind === 'assistant_message_id'
  )
  const out: ClaudeStreamEvent[] = []
  for (const e of events) {
    if (e.kind === 'tool_result') {
      out.push(e)
      state.needsAssistantSegmentOpener = true
      continue
    }
    if (e.kind === 'assistant_message_id') {
      state.needsAssistantSegmentOpener = false
      out.push(e)
      continue
    }
    const opensAssistantPayload =
      e.kind === 'assistant_text' || e.kind === 'assistant_thinking'
    if (
      opensAssistantPayload &&
      state.needsAssistantSegmentOpener &&
      !hasNaturalAssistantMessageId
    ) {
      out.push({
        kind: 'assistant_message_id',
        messageId: `${CURSOR_SYNTHETIC_ASSIST_PREFIX}${state.assistSegmentCounter}`,
      })
      state.assistSegmentCounter += 1
      state.needsAssistantSegmentOpener = false
    }
    out.push(e)
  }
  return out
}

export interface CursorAgentStreamParser {
  parseLine(
    data: unknown,
    options?: ParseCursorAgentStreamOptions
  ): ClaudeStreamEvent[] | null
}

/**
 * Stateful parser for one Cursor `agent --print --output-format stream-json` run.
 * Cursor NDJSON usually omits `message.id`; without synthetic `assistant_message_id`
 * events, `onAssistantSegmentBoundary` never runs and the harness persists a single DB row.
 * Same segment pattern as `createGeminiStreamParser`: new segment after each `tool_result`.
 */
export function createCursorAgentStreamParser(): CursorAgentStreamParser {
  const segmentState: CursorAgentSegmentState = {
    assistSegmentCounter: 0,
    needsAssistantSegmentOpener: true,
  }

  return {
    parseLine(data, options) {
      const raw = parseCursorAgentStreamObject(data, options)
      if (raw === null) {
        return null
      }
      return injectSyntheticAssistantSegmentIds(raw, segmentState)
    },
  }
}

/**
 * Parse one decoded NDJSON object from Cursor Agent stream-json output.
 * Returns null if the object is not a recognized Cursor stream shape.
 */
export function parseCursorAgentStreamObject(
  data: unknown,
  options?: ParseCursorAgentStreamOptions
): ClaudeStreamEvent[] | null {
  if (!isRecord(data)) {
    return null
  }

  const type = data.type
  if (typeof type !== 'string') {
    return null
  }

  const toolCallEvents = parseCursorAgentToolCall(data)
  if (toolCallEvents !== null) {
    return toolCallEvents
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
      ...(harnessTools && harnessTools.length > 0 ? { harnessTools } : {}),
    }
    return [ev]
  }

  if (type === 'assistant') {
    const message = data.message
    if (!isRecord(message)) {
      return null
    }
    const msg = message as unknown as CursorAssistantMessage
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
      const b = block as CursorContentBlock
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
    if (u && typeof u === 'object') {
      const ur = u as Record<string, unknown>
      const inTok =
        readNumber(ur, 'input_tokens') ?? readNumber(ur, 'inputTokens')
      const outTok =
        readNumber(ur, 'output_tokens') ?? readNumber(ur, 'outputTokens')
      if (inTok != null && outTok != null) {
        events.push({
          kind: 'assistant_usage_patch',
          inputTokens: inTok,
          outputTokens: outTok,
        })
      }
    }

    const prior = options?.priorAssistantPlainText ?? ''
    if (prior.length > 0) {
      let textOnThisLine = ''
      for (const block of blocks) {
        if (!isRecord(block)) {
          continue
        }
        const b = block as CursorContentBlock
        if (b.type === 'text' && typeof b.text === 'string') {
          textOnThisLine += b.text
        }
      }
      const normPrior = prior.trim()
      const normLine = textOnThisLine.trim()
      if (normLine.length > 0 && normLine === normPrior) {
        const withoutReplay = events.filter((e) => e.kind !== 'assistant_text')
        return withoutReplay.length > 0 ? withoutReplay : null
      }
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
      parsedUsage = parseCursorUsageRecord(usage)
    }
    return [
      {
        kind: 'result',
        sessionId: readString(data, 'session_id'),
        resultText: readString(data, 'result'),
        usage: parsedUsage,
        stopReason: readString(data, 'stop_reason'),
        isError: readBool(data, 'is_error') ?? readBool(data, 'isError'),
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
