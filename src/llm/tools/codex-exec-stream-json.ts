/**
 * Codex CLI `codex exec --json` NDJSON → same stream events as Claude Code
 * so `applyClaudeStreamEvent` / harness dispatch stay unified.
 *
 * Segments (separate assistant DB rows / UI bubbles), aligned with Claude `message.id` and
 * OpenCode `step_start` / `messageID`:
 * - `turn.started` → `codex-turn-N` (one Codex turn, like one session slice).
 * - After `command_execution` completes, the next `reasoning` or `agent_message` opens a new
 *   segment with `assistant_message_id` = that item’s `id` (mirrors a new agent step after tools).
 * - A second+ `agent_message` in the same segment (no tool in between) also gets a new `item.id`
 *   segment, like multiple Claude assistant messages in one turn.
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

interface CodexItemShape {
  id?: string
  type?: string
  text?: string
  command?: string
  aggregated_output?: string
  exit_code?: number | null
  status?: string
}

function readItem(data: Record<string, unknown>): CodexItemShape | null {
  const raw = data.item
  if (!isRecord(raw)) {
    return null
  }
  return {
    id: readString(raw, 'id'),
    type: readString(raw, 'type'),
    text: readString(raw, 'text'),
    command: readString(raw, 'command'),
    aggregated_output: readString(raw, 'aggregated_output'),
    exit_code:
      typeof raw.exit_code === 'number'
        ? raw.exit_code
        : raw.exit_code === null
          ? null
          : undefined,
    status: readString(raw, 'status'),
  }
}

function codexUsageToClaudeUsage(
  usage: Record<string, unknown> | undefined
): ClaudeResultUsage | undefined {
  if (!usage) {
    return undefined
  }
  const input = readNumber(usage, 'input_tokens')
  const output = readNumber(usage, 'output_tokens')
  const cached = readNumber(usage, 'cached_input_tokens')
  if (input == null && output == null && cached == null) {
    return undefined
  }
  return {
    ...(input != null ? { input_tokens: input } : {}),
    ...(output != null ? { output_tokens: output } : {}),
    ...(cached != null ? { cache_read_input_tokens: cached } : {}),
  }
}

const CODEX_EVENT_PREFIXES = ['thread.', 'turn.', 'item.'] as const

function isCodexEventType(t: string): boolean {
  return CODEX_EVENT_PREFIXES.some((p) => t.startsWith(p))
}

export interface CodexStreamParser {
  parseLine(data: unknown): ClaudeStreamEvent[] | null
}

/**
 * Stateful parser for one `codex exec --json` run (NDJSON lines in order).
 */
export function createCodexStreamParser(): CodexStreamParser {
  let turnOrdinal = -1
  /** Agent_message count in the current UI segment (resets on turn / post-tool boundary). */
  let agentMessagesInSegment = 0
  /** After tool results, next reasoning or agent_message should start a new segment (OpenCode step_start–like). */
  let pendingPostToolSegmentBreak = false
  let segmentIdFallback = 0

  function nextSegmentId(preferred: string | undefined): string {
    if (preferred && preferred.length > 0) {
      return preferred
    }
    segmentIdFallback += 1
    return `codex-seg-${segmentIdFallback}`
  }

  function parseLine(data: unknown): ClaudeStreamEvent[] | null {
    if (!isRecord(data)) {
      return null
    }

    const type = data.type
    if (typeof type !== 'string' || !isCodexEventType(type)) {
      return null
    }

    if (type === 'thread.started') {
      const threadId = readString(data, 'thread_id')
      if (!threadId) {
        return []
      }
      return [{ kind: 'session', sessionId: threadId }]
    }

    if (type === 'turn.started') {
      turnOrdinal += 1
      agentMessagesInSegment = 0
      pendingPostToolSegmentBreak = false
      return [
        {
          kind: 'assistant_message_id',
          messageId: `codex-turn-${turnOrdinal}`,
        },
      ]
    }

    if (type === 'turn.completed') {
      const usage = isRecord(data.usage) ? data.usage : undefined
      return [
        {
          kind: 'result',
          usage: codexUsageToClaudeUsage(usage),
        },
      ]
    }

    if (type === 'item.started') {
      const item = readItem(data)
      if (!item?.id || item.type !== 'command_execution') {
        return []
      }
      return [
        {
          kind: 'tool_use',
          id: item.id,
          name: 'command_execution',
          input: { command: item.command ?? '' },
        },
      ]
    }

    if (type === 'item.completed') {
      const item = readItem(data)
      if (!item?.id || !item.type) {
        return []
      }

      if (item.type === 'reasoning' && item.text && item.text.length > 0) {
        const events: ClaudeStreamEvent[] = []
        if (pendingPostToolSegmentBreak) {
          events.push({
            kind: 'assistant_message_id',
            messageId: nextSegmentId(item.id),
          })
          pendingPostToolSegmentBreak = false
          agentMessagesInSegment = 0
        }
        events.push({ kind: 'assistant_thinking', text: item.text })
        return events
      }

      if (item.type === 'agent_message' && item.text && item.text.length > 0) {
        const events: ClaudeStreamEvent[] = []
        if (turnOrdinal < 0) {
          turnOrdinal = 0
          agentMessagesInSegment = 0
          pendingPostToolSegmentBreak = false
          events.push({
            kind: 'assistant_message_id',
            messageId: 'codex-turn-0',
          })
        }
        if (pendingPostToolSegmentBreak) {
          events.push({
            kind: 'assistant_message_id',
            messageId: nextSegmentId(item.id),
          })
          pendingPostToolSegmentBreak = false
          agentMessagesInSegment = 0
        } else if (agentMessagesInSegment >= 1) {
          events.push({
            kind: 'assistant_message_id',
            messageId: nextSegmentId(item.id),
          })
          agentMessagesInSegment = 0
        }
        agentMessagesInSegment += 1
        events.push({ kind: 'assistant_text', text: item.text })
        return events
      }

      if (item.type === 'command_execution') {
        const events: ClaudeStreamEvent[] = [
          {
            kind: 'tool_use',
            id: item.id,
            name: 'command_execution',
            input: { command: item.command ?? '' },
          },
          {
            kind: 'tool_result',
            toolUseId: item.id,
            content: item.aggregated_output ?? '',
            isError:
              item.exit_code != null &&
              item.exit_code !== 0,
          },
        ]
        pendingPostToolSegmentBreak = true
        return events
      }

      return []
    }

    return []
  }

  return { parseLine }
}
