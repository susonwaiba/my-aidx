/**
 * Golden-path tests traced from doc/cursor-agent-hi-console.md (stream-json +
 * stream-partial-output). Confirms {@link createCursorAgentStreamParser} +
 * {@link applyClaudeStreamEvent} match real Cursor CLI shapes.
 */

import { describe, it, expect } from 'vitest'
import {
  applyClaudeStreamEvent,
  createEmptyLlmHiResponse,
  type ClaudeStreamEvent,
  type LlmHiLikeResponse,
} from '@/llm/tools/claude-code-stream-json'
import { CURSOR_AGENT_READ_FILE_TOOL_NAME } from '@/llm/tools/cursor-agent-tool-call'
import { createCursorAgentStreamParser } from '@/llm/tools/cursor-agent-stream-json'

function foldCursorStreamLines(lines: string[]): {
  state: LlmHiLikeResponse
  allEvents: ClaudeStreamEvent[]
} {
  const parser = createCursorAgentStreamParser()
  const state = createEmptyLlmHiResponse('harness-pending-doc-fixture')
  const allEvents: ClaudeStreamEvent[] = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      continue
    }
    const data: unknown = JSON.parse(trimmed)
    const events = parser.parseLine(data, {
      priorAssistantPlainText: state.content,
    })
    expect(events).not.toBeNull()
    for (const e of events!) {
      allEvents.push(e)
      applyClaudeStreamEvent(state, e)
    }
  }
  return { state, allEvents }
}

/** Lines 7–17 from doc/cursor-agent-hi-console.md (“Hi” run). */
const DOC_HI_STREAM_LINES: string[] = [
  '{"type":"system","subtype":"init","apiKeySource":"login","cwd":"/home/suson/me/react-block-editor","session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","model":"Composer 2 Fast","permissionMode":"default"}',
  '{"type":"user","message":{"role":"user","content":[{"type":"text","text":"Hi"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425"}',
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"\\nHi.\\n\\nYou’re i"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233532}',
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"n the **react-blo"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233540}',
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"ck-editor** repo with"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233558}',
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":" some in-progress c"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233584}',
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"hanges (including "}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233596}',
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"`block-state."}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233601}',
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"tsx` and edits to blocks/README/TODO). What would you like to work on next?"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233628}',
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"\\nHi.\\n\\nYou’re in the **react-block-editor** repo with some in-progress changes (including `block-state.tsx` and edits to blocks/README/TODO). What would you like to work on next?"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425"}',
  '{"type":"result","subtype":"success","duration_ms":6902,"duration_api_ms":6902,"is_error":false,"result":"\\nHi.\\n\\nYou’re in the **react-block-editor** repo with some in-progress changes (including `block-state.tsx` and edits to blocks/README/TODO). What would you like to work on next?","session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","request_id":"e978e2a4-8394-41e0-b932-3e35b557f544","usage":{"inputTokens":5172,"outputTokens":81,"cacheReadTokens":5056,"cacheWriteTokens":0}}',
]

describe('doc/cursor-agent-hi-console.md — “Hi” stream', () => {
  it('folds partial assistant deltas, drops full replay, applies result usage', () => {
    const { state } = foldCursorStreamLines(DOC_HI_STREAM_LINES)
    const expectedFull =
      '\nHi.\n\nYou’re in the **react-block-editor** repo with some in-progress changes (including `block-state.tsx` and edits to blocks/README/TODO). What would you like to work on next?'
    expect(state.content).toBe(expectedFull)
    expect(state.response_metadata.session_id).toBe(
      '0819c959-c41c-465d-995b-8a42c6d6a425'
    )
    expect(state.response_metadata.model).toBe('Composer 2 Fast')
    expect(state.response_metadata.cwd).toBe(
      '/home/suson/me/react-block-editor'
    )
    expect(state.usage_metadata.input_tokens).toBe(5172)
    expect(state.usage_metadata.output_tokens).toBe(81)
    const details = state.usage_metadata.input_token_details
    expect(details.cache_read_input_tokens).toBe(5056)
    expect(details.cache_creation_input_tokens).toBe(0)
  })

  it('emits a single synthetic segment for text-only run (no tool_result)', () => {
    const { allEvents } = foldCursorStreamLines(DOC_HI_STREAM_LINES)
    const ids = allEvents.filter((e) => e.kind === 'assistant_message_id')
    expect(ids).toHaveLength(1)
    expect(ids[0]).toMatchObject({
      kind: 'assistant_message_id',
      messageId: 'cursor-assist-0',
    })
  })

  it('does not duplicate assistant_text on the full replay line (only session/usage etc.)', () => {
    const parser = createCursorAgentStreamParser()
    const state = createEmptyLlmHiResponse('x')
    for (const line of DOC_HI_STREAM_LINES.slice(0, -2)) {
      const ev = parser.parseLine(JSON.parse(line) as unknown, {
        priorAssistantPlainText: state.content,
      })
      for (const e of ev ?? []) {
        applyClaudeStreamEvent(state, e)
      }
    }
    const replayLine = JSON.parse(
      DOC_HI_STREAM_LINES[DOC_HI_STREAM_LINES.length - 2] as string
    ) as unknown
    const replayEvents = parser.parseLine(replayLine, {
      priorAssistantPlainText: state.content,
    })
    expect(replayEvents?.some((e) => e.kind === 'assistant_text')).toBe(false)
  })
})

/**
 * Doc “tool call” section: system, user, two assistant newlines, two read started,
 * two read completed (short file bodies), one post-tool assistant line.
 */
const DOC_TOOL_PREFIX_LINES: string[] = [
  '{"type":"system","subtype":"init","apiKeySource":"login","cwd":"/home/suson/me/aidx","session_id":"d6cd428f-36ff-4f08-9093-2fd46495f8be","model":"Composer 2 Fast","permissionMode":"default"}',
  '{"type":"user","message":{"role":"user","content":[{"type":"text","text":"Read README.md and package.json"}]},"session_id":"d6cd428f-36ff-4f08-9093-2fd46495f8be"}',
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"\\n\\n\\n"}]},"session_id":"d6cd428f-36ff-4f08-9093-2fd46495f8be","timestamp_ms":1775307224023}',
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"\\n\\n\\n"}]},"session_id":"d6cd428f-36ff-4f08-9093-2fd46495f8be","model_call_id":"c69f88b1-cc6b-4711-807b-84705bf53b69-0-ngiw","timestamp_ms":1775307224087}',
  '{"type":"tool_call","subtype":"started","call_id":"tool_b49a0a68-50cc-4f18-8548-20cca249c1b","tool_call":{"readToolCall":{"args":{"path":"/home/suson/me/aidx/README.md"}}},"model_call_id":"c69f88b1-cc6b-4711-807b-84705bf53b69-0-ngiw","session_id":"d6cd428f-36ff-4f08-9093-2fd46495f8be","timestamp_ms":1775307224087}',
  '{"type":"tool_call","subtype":"started","call_id":"tool_7e7a694c-336b-45ff-a60b-9c7dc165ae7","tool_call":{"readToolCall":{"args":{"path":"/home/suson/me/aidx/package.json"}}},"model_call_id":"c69f88b1-cc6b-4711-807b-84705bf53b69-0-ngiw","session_id":"d6cd428f-36ff-4f08-9093-2fd46495f8be","timestamp_ms":1775307224120}',
  '{"type":"tool_call","subtype":"completed","call_id":"tool_b49a0a68-50cc-4f18-8548-20cca249c1b","tool_call":{"readToolCall":{"args":{"path":"/home/suson/me/aidx/README.md"},"result":{"success":{"content":"# bun-react-tailwind-template\\n","isEmpty":false,"exceededLimit":false,"path":"/home/suson/me/aidx/README.md"}}}},"session_id":"d6cd428f-36ff-4f08-9093-2fd46495f8be"}',
  '{"type":"tool_call","subtype":"completed","call_id":"tool_7e7a694c-336b-45ff-a60b-9c7dc165ae7","tool_call":{"readToolCall":{"args":{"path":"/home/suson/me/aidx/package.json"},"result":{"success":{"content":"{\\n  \\"name\\": \\"bun-react-template\\"\\n}\\n","isEmpty":false,"exceededLimit":false,"path":"/home/suson/me/aidx/package.json"}}}},"session_id":"d6cd428f-36ff-4f08-9093-2fd46495f8be"}',
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"\\n### `README.md`\\n"}]},"session_id":"d6cd428f-36ff-4f08-9093-2fd46495f8be","timestamp_ms":1775307224989}',
]

describe('doc/cursor-agent-hi-console.md — tool-call prefix', () => {
  it('parses readToolCall started/completed and merges two tools into state', () => {
    const { state } = foldCursorStreamLines(DOC_TOOL_PREFIX_LINES)
    expect(state.tool_calls).toHaveLength(2)
    expect(state.tool_calls[0].name).toBe(CURSOR_AGENT_READ_FILE_TOOL_NAME)
    expect(state.tool_calls[0].args.path).toBe('/home/suson/me/aidx/README.md')
    expect(state.tool_calls[0].output).toContain('bun-react-tailwind-template')
    expect(state.tool_calls[1].name).toBe(CURSOR_AGENT_READ_FILE_TOOL_NAME)
    expect(state.tool_calls[1].args.path).toBe(
      '/home/suson/me/aidx/package.json'
    )
    expect(state.tool_calls[1].output).toContain('bun-react-template')
  })

  it('opens a new synthetic segment after tool_result (post-tool assistant)', () => {
    const { allEvents } = foldCursorStreamLines(DOC_TOOL_PREFIX_LINES)
    const ids = allEvents.filter((e) => e.kind === 'assistant_message_id')
    expect(ids.map((e) => (e.kind === 'assistant_message_id' ? e.messageId : ''))).toEqual([
      'cursor-assist-0',
      'cursor-assist-1',
    ])
  })

  it('accumulates pre-tool newlines and post-tool heading in content', () => {
    const { state } = foldCursorStreamLines(DOC_TOOL_PREFIX_LINES)
    expect(state.content).toBe('\n\n\n\n\n\n\n### `README.md`\n')
  })
})
