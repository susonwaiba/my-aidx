/**
 * Gemini CLI `--output-format stream-json` NDJSON → Claude-style stream events
 * (see doc/gemini-hi-console.md, doc/gemini-help.md).
 */

import type {
  ClaudeResultUsage,
  ClaudeStreamEvent,
} from '@/llm/tools/claude-code-stream-json'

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

/** Gemini `tool_result.status` is usually `success`; tolerate missing or alternate casing. */
function geminiToolResultIsError(statusRaw: string | undefined): boolean {
  if (statusRaw == null || statusRaw.length === 0) {
    return false
  }
  return statusRaw.toLowerCase() !== 'success'
}

function geminiStatsToClaudeUsage(
  stats: Record<string, unknown> | undefined
): ClaudeResultUsage | undefined {
  if (!stats) {
    return undefined
  }
  const input = readNumber(stats, 'input_tokens')
  const output = readNumber(stats, 'output_tokens')
  const cached = readNumber(stats, 'cached')
  if (input == null && output == null && cached == null) {
    return undefined
  }
  return {
    ...(input != null ? { input_tokens: input } : {}),
    ...(output != null ? { output_tokens: output } : {}),
    ...(cached != null ? { cache_read_input_tokens: cached } : {}),
  }
}

function isRecognizedGeminiObject(data: Record<string, unknown>): boolean {
  const t = data.type
  if (typeof t !== 'string') {
    return false
  }
  if (t === 'init') {
    return true
  }
  if (t === 'message') {
    const role = data.role
    return role === 'user' || role === 'assistant'
  }
    if (t === 'tool_use') {
      const id =
        typeof data.tool_id === 'string'
          ? data.tool_id
          : typeof data.toolId === 'string'
            ? data.toolId
            : undefined
      const name =
        typeof data.tool_name === 'string'
          ? data.tool_name
          : typeof data.toolName === 'string'
            ? data.toolName
            : undefined
      return (
        typeof id === 'string' &&
        id.length > 0 &&
        typeof name === 'string' &&
        name.length > 0 &&
        (data.parameters === undefined || isRecord(data.parameters))
      )
    }
    if (t === 'tool_result') {
      const id =
        typeof data.tool_id === 'string'
          ? data.tool_id
          : typeof data.toolId === 'string'
            ? data.toolId
            : undefined
      return typeof id === 'string' && id.length > 0
    }
  if (t === 'result') {
    return true
  }
  return false
}

export interface GeminiStreamParser {
  parseLine(data: unknown): ClaudeStreamEvent[] | null
}

/**
 * Stateful parser for one `gemini … --output-format stream-json` run.
 * Segment boundaries mirror Codex/OpenCode: new `assistant_message_id` after tool results
 * and before the next assistant deltas.
 */
export function createGeminiStreamParser(): GeminiStreamParser {
  let assistSegmentCounter = 0
  let needsAssistantSegmentOpener = true

  function parseLine(data: unknown): ClaudeStreamEvent[] | null {
    if (!isRecord(data) || !isRecognizedGeminiObject(data)) {
      return null
    }

    const type = data.type as string

    if (type === 'init') {
      const sessionId = readString(data, 'session_id')
      if (!sessionId) {
        return []
      }
      return [
        {
          kind: 'session',
          sessionId,
          model: readString(data, 'model'),
        },
      ]
    }

    if (type === 'message') {
      if (data.role === 'user') {
        return []
      }
      if (data.role !== 'assistant') {
        return []
      }
      const content = readString(data, 'content')
      if (!content || content.length === 0) {
        return []
      }
      const events: ClaudeStreamEvent[] = []
      if (needsAssistantSegmentOpener) {
        events.push({
          kind: 'assistant_message_id',
          messageId: `gemini-assist-${assistSegmentCounter}`,
        })
        assistSegmentCounter += 1
        needsAssistantSegmentOpener = false
      }
      events.push({ kind: 'assistant_text', text: content })
      return events
    }

    if (type === 'tool_use') {
      const name =
        readString(data, 'tool_name') ?? readString(data, 'toolName')
      const id = readString(data, 'tool_id') ?? readString(data, 'toolId')
      const rawParams = data.parameters
      const input = isRecord(rawParams) ? rawParams : {}
      if (!name || !id) {
        return []
      }
      return [{ kind: 'tool_use', id, name, input }]
    }

    if (type === 'tool_result') {
      const id = readString(data, 'tool_id') ?? readString(data, 'toolId')
      if (!id) {
        return []
      }
      needsAssistantSegmentOpener = true
      const rawOut = data.output ?? data.result
      const contentStr =
        typeof rawOut === 'string'
          ? rawOut
          : rawOut != null
            ? JSON.stringify(rawOut)
            : ''
      const status = readString(data, 'status')
      const isError = geminiToolResultIsError(status)
      return [
        {
          kind: 'tool_result',
          toolUseId: id,
          content: contentStr,
          isError,
        },
      ]
    }

    if (type === 'result') {
      const stats = isRecord(data.stats) ? data.stats : undefined
      const usage = geminiStatsToClaudeUsage(stats)
      const status = readString(data, 'status')
      const durationMs =
        stats != null ? readNumber(stats, 'duration_ms') : undefined
      const modelUsage =
        stats != null && isRecord(stats.models)
          ? (stats.models as Record<string, unknown>)
          : undefined
      return [
        {
          kind: 'result',
          usage,
          stopReason: status ?? undefined,
          isError: status != null && status !== 'success',
          ...(durationMs != null ? { durationMs } : {}),
          ...(modelUsage != null ? { modelUsage } : {}),
        },
      ]
    }

    return null
  }

  return { parseLine }
}

/**
 * When Gemini prints log text before JSON on the same line (see doc sample), extract the first
 * top-level `{ … }` object.
 */
export function extractFirstBalancedJsonFromLine(line: string): string | null {
  const start = line.indexOf('{')
  if (start < 0) {
    return null
  }
  let depth = 0
  let inString = false
  let escape = false
  for (let i = start; i < line.length; i += 1) {
    const c = line[i]
    if (escape) {
      escape = false
      continue
    }
    if (inString) {
      if (c === '\\') {
        escape = true
      } else if (c === '"') {
        inString = false
      }
      continue
    }
    if (c === '"') {
      inString = true
      continue
    }
    if (c === '{') {
      depth += 1
    } else if (c === '}') {
      depth -= 1
      if (depth === 0) {
        return line.slice(start, i + 1)
      }
    }
  }
  return null
}
