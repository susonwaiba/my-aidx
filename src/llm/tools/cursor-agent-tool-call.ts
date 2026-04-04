/**
 * Cursor Agent `tool_call` NDJSON (shellToolCall) → ClaudeStreamEvent tool_use / tool_result.
 * See doc/cursor-agent-hi-console.md “Cursor agent git commit”.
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

/** Stable tool name for UI / persistence (matches “shell command” semantics). */
export const CURSOR_AGENT_SHELL_TOOL_NAME = 'shell'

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

/**
 * Map `type: "tool_call"` with `tool_call.shellToolCall` to stream events.
 * Returns `[]` when the line is recognized but produces no events; `null` if not a tool_call line.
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
    return []
  }

  const shell = toolCall.shellToolCall
  if (!isRecord(shell)) {
    return []
  }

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
  const sessionId = readString(data, 'session_id')
  if (sessionId) {
    events.push({ kind: 'session', sessionId })
  }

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
