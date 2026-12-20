/**
 * OpenCode `opencode run --format=json` NDJSON → Claude-style stream events
 * (see doc/opencode-hi-console.md, doc/opencode-help.md).
 */

import type { ClaudeStreamEvent, ClaudeResultUsage } from '@/llm/tools/claude-code-stream-json'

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

function readSessionId(root: Record<string, unknown>): string | undefined {
  return readString(root, 'sessionID') ?? readString(root, 'sessionId')
}

function readPart(root: Record<string, unknown>): Record<string, unknown> | null {
  const p = root.part
  return isRecord(p) ? p : null
}

function mapOpencodeTokensToUsage(
  tokens: Record<string, unknown> | undefined
): ClaudeResultUsage | undefined {
  if (!tokens) {
    return undefined
  }
  const input = readNumber(tokens, 'input')
  const output = readNumber(tokens, 'output')
  if (input == null && output == null) {
    return undefined
  }
  const usage: ClaudeResultUsage = {
    input_tokens: input ?? 0,
    output_tokens: output ?? 0,
  }
  const cache = tokens.cache
  if (isRecord(cache)) {
    const read = readNumber(cache, 'read')
    const write = readNumber(cache, 'write')
    if (read != null || write != null) {
      usage.cache_read_input_tokens = read
      usage.cache_creation_input_tokens = write
    }
  }
  return usage
}

/**
 * Parse one NDJSON object from `opencode run --format=json` stdout.
 * Returns null if the object is not OpenCode run JSON.
 */
export function parseOpencodeRunStreamObject(
  data: unknown
): ClaudeStreamEvent[] | null {
  if (!isRecord(data)) {
    return null
  }

  const type = data.type
  if (typeof type !== 'string') {
    return null
  }

  const sessionId = readSessionId(data)
  const part = readPart(data)

  switch (type) {
    case 'step_start': {
      const events: ClaudeStreamEvent[] = []
      if (sessionId) {
        events.push({ kind: 'session', sessionId })
      }
      const messageId =
        part != null
          ? readString(part, 'messageID') ?? readString(part, 'messageId')
          : undefined
      if (messageId) {
        events.push({ kind: 'assistant_message_id', messageId })
      }
      return events.length > 0 ? events : []
    }
    case 'reasoning': {
      const text =
        part != null
          ? readString(part, 'text')
          : readString(data, 'text')
      if (!text || text.length === 0) {
        return []
      }
      return [{ kind: 'assistant_thinking', text }]
    }
    case 'text': {
      const text =
        part != null
          ? readString(part, 'text')
          : readString(data, 'text')
      if (!text || text.length === 0) {
        return []
      }
      return [{ kind: 'assistant_text', text }]
    }
    case 'tool_use': {
      if (part == null) {
        return null
      }
      // Older OpenCode: `part.callID` (and `part.id` is the part id). v2.6+: the
      // call id moved to `part.id` and the part id to `part.partID`.
      const callId =
        readString(part, 'callID') ??
        readString(part, 'callId') ??
        readString(part, 'id')
      const toolName = readString(part, 'tool')
      const stateRaw = part.state
      if (!callId || !toolName || !isRecord(stateRaw)) {
        return null
      }
      const state = stateRaw
      const input = state.input
      const args = isRecord(input) ? input : {}
      const status = readString(state, 'status')
      const events: ClaudeStreamEvent[] = [
        { kind: 'tool_use', id: callId, name: toolName, input: args },
      ]
      if (status === 'completed' || status === 'error') {
        const rawOut = state.output
        const contentStr =
          typeof rawOut === 'string'
            ? rawOut
            : rawOut != null
              ? JSON.stringify(rawOut)
              : ''
        events.push({
          kind: 'tool_result',
          toolUseId: callId,
          content: contentStr,
          isError: status === 'error',
        })
      }
      return events
    }
    case 'step_finish': {
      if (part == null) {
        return []
      }
      const reason = readString(part, 'reason')
      const tokensRaw = part.tokens
      const usage = isRecord(tokensRaw)
        ? mapOpencodeTokensToUsage(tokensRaw)
        : undefined
      const ev: ClaudeStreamEvent = {
        kind: 'result',
        sessionId: sessionId ?? undefined,
        stopReason: reason ?? undefined,
        usage,
      }
      return [ev]
    }
    case 'error': {
      // e.g. {"type":"error","sessionID":"","error":{"message":"Invalid model reference: …"}}
      const err = isRecord(data.error) ? data.error : null
      const message =
        (err != null ? readString(err, 'message') : undefined) ??
        readString(data, 'message') ??
        'OpenCode reported an error'
      return [
        {
          kind: 'result',
          sessionId: sessionId || undefined,
          resultText: `OpenCode error: ${message}`,
          stopReason: 'error',
          isError: true,
        },
      ]
    }
    default: {
      return []
    }
  }
}
