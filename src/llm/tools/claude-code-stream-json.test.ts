import { describe, it, expect } from 'vitest'
import {
  applyClaudeStreamEvent,
  createEmptyLlmHiResponse,
  parseClaudeCodeStreamObject,
} from '@/llm/tools/claude-code-stream-json'

/** NDJSON lines from doc/claude-hi-console.md (stream-json "hi") */
const DOC_LINES = [
  '{"type":"system","subtype":"init","cwd":"/tmp/w","session_id":"156b06d2-5849-442b-96c4-1388c9de3390","model":"qwen3.5:9b","claude_code_version":"2.1.90"}',
  '{"type":"assistant","message":{"id":"msg_60b5fb58d7ddee4e43fa0067","content":[{"type":"thinking","thinking":"The user is greeting me."}],"usage":{"input_tokens":25298,"output_tokens":0}},"session_id":"156b06d2-5849-442b-96c4-1388c9de3390"}',
  '{"type":"assistant","message":{"id":"msg_60b5fb58d7ddee4e43fa0067","content":[{"type":"text","text":"Hello! How can I help you today?"}],"usage":{"input_tokens":25298,"output_tokens":0}},"session_id":"156b06d2-5849-442b-96c4-1388c9de3390"}',
  '{"type":"result","subtype":"success","is_error":false,"duration_ms":8898,"result":"Hello! How can I help you today?","stop_reason":"end_turn","session_id":"156b06d2-5849-442b-96c4-1388c9de3390","total_cost_usd":0.07332,"usage":{"input_tokens":24255,"output_tokens":37,"cache_read_input_tokens":0,"cache_creation_input_tokens":0}}',
]

function foldDocSample(): ReturnType<typeof createEmptyLlmHiResponse> {
  const state = createEmptyLlmHiResponse('harness-pending-test')
  for (const line of DOC_LINES) {
    const events = parseClaudeCodeStreamObject(JSON.parse(line) as unknown)
    expect(events).not.toBeNull()
    for (const e of events!) {
      applyClaudeStreamEvent(state, e)
    }
  }
  return state
}

describe('parseClaudeCodeStreamObject + applyClaudeStreamEvent', () => {
  it('accumulates reasoning, assistant text, and final usage (doc-shaped stream)', () => {
    const state = foldDocSample()
    expect(state.content).toBe('Hello! How can I help you today?')
    expect(state.additional_kwargs.reasoning_content).toBe(
      'The user is greeting me.'
    )
    expect(state.usage_metadata.input_tokens).toBe(24255)
    expect(state.usage_metadata.output_tokens).toBe(37)
    expect(state.usage_metadata.total_tokens).toBe(24292)
    expect(state.response_metadata.session_id).toBe(
      '156b06d2-5849-442b-96c4-1388c9de3390'
    )
    expect(state.response_metadata.done).toBe(true)
    expect(state.response_metadata.done_reason).toBe('end_turn')
    expect(state.response_metadata.total_cost_usd).toBe(0.07332)
    expect(state.response_metadata.duration_ms).toBe(8898)
    expect(state.id).toBe('msg_60b5fb58d7ddee4e43fa0067')
  })

  it('does not duplicate result text when assistant already streamed text', () => {
    const state = foldDocSample()
    expect(state.content.split('Hello!').length - 1).toBe(1)
  })

  it('returns null for unrelated JSON', () => {
    expect(parseClaudeCodeStreamObject({ foo: 1 })).toBeNull()
  })

  it('maps system init tools list and assistant-embedded tool_use + user tool_result', () => {
    const state = createEmptyLlmHiResponse('harness-pending-tools')
    const lines = [
      '{"type":"system","subtype":"init","session_id":"s1","tools":["Bash","Read","Glob"],"model":"m1"}',
      '{"type":"assistant","message":{"id":"msg_a","content":[{"type":"tool_use","id":"call_x","name":"Bash","input":{"command":"git status"}}]},"session_id":"s1"}',
      '{"type":"user","message":{"role":"user","content":[{"tool_use_id":"call_x","type":"tool_result","content":"clean","is_error":false}]},"session_id":"s1"}',
    ]
    for (const line of lines) {
      const events = parseClaudeCodeStreamObject(JSON.parse(line) as unknown)
      expect(events).not.toBeNull()
      for (const e of events!) {
        applyClaudeStreamEvent(state, e)
      }
    }
    expect(state.response_metadata.harness_tools).toEqual(['Bash', 'Read', 'Glob'])
    expect(state.tool_calls).toHaveLength(1)
    expect(state.tool_calls[0]).toMatchObject({
      id: 'call_x',
      name: 'Bash',
      args: { command: 'git status' },
      output: 'clean',
      is_error: false,
    })
  })
})
