/**
 * Cursor Agent `tool_call` NDJSON (`shellToolCall`, `readToolCall`, …) → ClaudeStreamEvent.
 * See doc/cursor-agent-hi-console.md (“Cursor agent tool call”).
 */

import type { ClaudeStreamEvent } from '@/llm/tools/claude-code-stream-json'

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

/** Stable tool name for UI / persistence (matches “shell command” semantics). */
export const CURSOR_AGENT_SHELL_TOOL_NAME = 'shell'

/** Cursor read-file tool in stream-json (`readToolCall`). */
export const CURSOR_AGENT_READ_FILE_TOOL_NAME = 'read_file'

function formatShellSuccessOutput(success: Record<string, unknown>): {
  text: string
  isError: boolean
} {
  const exitCode = readNumber(success, 'exitCode')
  const stdout =
    readString(success, 'stdout') ??
    readString(success, 'interleavedOutput') ??
    ''
  const stderr = readString(success, 'stderr') ?? ''
  const parts: string[] = []
  if (stdout.length > 0) {
    parts.push(stdout)
  }
  if (stderr.length > 0) {
    parts.push(`[stderr]\n${stderr}`)
  }
  const text =
    parts.join('\n').trimEnd().length > 0
      ? parts.join('\n').trimEnd()
      : '(no output)'
  const isError = exitCode != null && exitCode !== 0
  return { text, isError }
}

function formatReadFileSuccessOutput(success: Record<string, unknown>): string {
  let text = readString(success, 'content') ?? ''
  if (readBool(success, 'exceededLimit') === true) {
    const suffix = '\n\n[Read truncated: exceeded limit]'
    text = text.length > 0 ? `${text.trimEnd()}${suffix}` : suffix.trim()
  }
  if (text.length === 0 && readBool(success, 'isEmpty') === true) {
    return '(empty file)'
  }
  if (text.length === 0) {
    return '(no content)'
  }
  return text
}

function pushSessionIfPresent(
  events: ClaudeStreamEvent[],
  data: Record<string, unknown>
): void {
  const sessionId = readString(data, 'session_id')
  if (sessionId) {
    events.push({ kind: 'session', sessionId })
  }
}

function parseShellToolCallEvents(
  data: Record<string, unknown>,
  shell: Record<string, unknown>,
  callId: string,
  subtype: string | undefined
): ClaudeStreamEvent[] {
  const args = isRecord(shell.args) ? shell.args : {}
  const command = readString(args, 'command') ?? ''
  const description =
    readString(shell, 'description') ??
    readString(args, 'description') ??
    ''

  const input: Record<string, unknown> = {
    command,
    ...(description.length > 0 ? { description } : {}),
  }

  const events: ClaudeStreamEvent[] = []
  pushSessionIfPresent(events, data)

  if (subtype === 'started') {
    events.push({
      kind: 'tool_use',
      id: callId,
      name: CURSOR_AGENT_SHELL_TOOL_NAME,
      input,
    })
    return events
  }

  if (subtype === 'completed') {
    events.push({
      kind: 'tool_use',
      id: callId,
      name: CURSOR_AGENT_SHELL_TOOL_NAME,
      input,
    })

    const resultBlock = shell.result
    let contentStr = ''
    let isError = false

    if (isRecord(resultBlock)) {
      const success = resultBlock.success
      if (isRecord(success)) {
        const out = formatShellSuccessOutput(success)
        contentStr = out.text
        isError = out.isError
      }
      const failure = resultBlock.failure
      if (isRecord(failure)) {
        isError = true
        contentStr =
          readString(failure, 'message') ??
          readString(failure, 'error') ??
          JSON.stringify(failure)
      }
    }

    events.push({
      kind: 'tool_result',
      toolUseId: callId,
      content: contentStr,
      isError,
    })
    return events
  }

  return []
}

function parseReadToolCallEvents(
  data: Record<string, unknown>,
  read: Record<string, unknown>,
  callId: string,
  subtype: string | undefined
): ClaudeStreamEvent[] {
  const args = isRecord(read.args) ? read.args : {}
  const path = readString(args, 'path') ?? ''
  const input: Record<string, unknown> = { path }

  const events: ClaudeStreamEvent[] = []
  pushSessionIfPresent(events, data)

  if (subtype === 'started') {
    events.push({
      kind: 'tool_use',
      id: callId,
      name: CURSOR_AGENT_READ_FILE_TOOL_NAME,
      input,
    })
    return events
  }

  if (subtype === 'completed') {
    events.push({
      kind: 'tool_use',
      id: callId,
      name: CURSOR_AGENT_READ_FILE_TOOL_NAME,
      input,
    })

    const resultBlock = read.result
    let contentStr = ''
    let isError = false

    if (isRecord(resultBlock)) {
      const success = resultBlock.success
      if (isRecord(success)) {
        contentStr = formatReadFileSuccessOutput(success)
      }
      const failure = resultBlock.failure
      if (isRecord(failure)) {
        isError = true
        contentStr =
          readString(failure, 'message') ??
          readString(failure, 'error') ??
          JSON.stringify(failure)
      }
    }

    events.push({
      kind: 'tool_result',
      toolUseId: callId,
      content: contentStr,
      isError,
    })
    return events
  }

  return []
}

/**
 * Map `type: "tool_call"` with a known `tool_call.*` variant to stream events.
 * Returns `null` if this is not a `tool_call` line or the variant is unknown (caller may log).
 * Returns `[]` for `tool_call` without `call_id` or unsupported `subtype` on a known variant.
 */
export function parseCursorAgentToolCall(
  data: Record<string, unknown>
): ClaudeStreamEvent[] | null {
  if (readString(data, 'type') !== 'tool_call') {
    return null
  }

  const subtype = readString(data, 'subtype')
  const callId = readString(data, 'call_id')
  if (!callId) {
    return []
  }

  const toolCall = data.tool_call
  if (!isRecord(toolCall)) {
    return null
  }

  const shell = toolCall.shellToolCall
  if (isRecord(shell)) {
    return parseShellToolCallEvents(data, shell, callId, subtype)
  }

  const readTool = toolCall.readToolCall
  if (isRecord(readTool)) {
    return parseReadToolCallEvents(data, readTool, callId, subtype)
  }

  return null
}
