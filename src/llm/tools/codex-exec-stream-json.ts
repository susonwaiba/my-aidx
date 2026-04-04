/**
 * Codex CLI `codex exec --json` NDJSON → same stream events as Claude Code
 * so `applyClaudeStreamEvent` / harness dispatch stay unified.
 *
 * Segments (separate assistant DB rows / UI bubbles), matching Claude `message.id` behavior:
 * - Each `turn.started` opens a new segment (`codex-turn-N`).
 * - Additional `agent_message` items in the same turn get `codex-msg-N-M` so multiple
 *   visible replies in one turn still split.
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
  let agentMessagesInTurn = 0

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
      agentMessagesInTurn = 0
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
        return [{ kind: 'assistant_thinking', text: item.text }]
      }

      if (item.type === 'agent_message' && item.text && item.text.length > 0) {
        const events: ClaudeStreamEvent[] = []
        if (turnOrdinal < 0) {
          turnOrdinal = 0
          agentMessagesInTurn = 0
          events.push({
            kind: 'assistant_message_id',
            messageId: 'codex-turn-0',
          })
        }
        agentMessagesInTurn += 1
        if (agentMessagesInTurn > 1) {
          events.push({
            kind: 'assistant_message_id',
            messageId: `codex-msg-${turnOrdinal}-${agentMessagesInTurn}`,
          })
        }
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
        return events
      }

      return []
    }

    return []
  }

  return { parseLine }
}
