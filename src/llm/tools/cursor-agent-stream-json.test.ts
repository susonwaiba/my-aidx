import { describe, it, expect } from 'vitest'
import {
  applyClaudeStreamEvent,
  createEmptyLlmHiResponse,
  parseClaudeCodeStreamObject,
} from '@/llm/tools/claude-code-stream-json'
import {
  createCursorAgentStreamParser,
  parseCursorAgentStreamObject,
} from '@/llm/tools/cursor-agent-stream-json'

describe('parseCursorAgentStreamObject', () => {
  it('maps result.usage camelCase (doc/cursor-agent-hi-console.md)', () => {
    const line =
      '{"type":"result","subtype":"success","duration_ms":6902,"duration_api_ms":6902,"is_error":false,"result":"Hi there","session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","request_id":"e978e2a4-8394-41e0-b932-3e35b557f544","usage":{"inputTokens":5172,"outputTokens":81,"cacheReadTokens":5056,"cacheWriteTokens":0}}'
    const events = parseCursorAgentStreamObject(JSON.parse(line) as unknown)
    expect(events).not.toBeNull()
    const resultEv = events!.find((e) => e.kind === 'result')
    expect(resultEv?.kind).toBe('result')
    if (resultEv?.kind === 'result') {
      expect(resultEv.usage?.input_tokens).toBe(5172)
      expect(resultEv.usage?.output_tokens).toBe(81)
      expect(resultEv.usage?.cache_read_input_tokens).toBe(5056)
      expect(resultEv.usage?.cache_creation_input_tokens).toBe(0)
    }
  })

  it('accumulates stream-json assistant deltas into state (partial text lines)', () => {
    const state = createEmptyLlmHiResponse('harness-pending-cursor')
    const lines = [
      '{"type":"system","subtype":"init","session_id":"s-cursor","model":"Composer 2 Fast","cwd":"/tmp/p"}',
      '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"Hello "}]},"session_id":"s-cursor"}',
      '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"world"}]},"session_id":"s-cursor"}',
      '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"Hello world"}]},"session_id":"s-cursor"}',
      '{"type":"result","subtype":"success","is_error":false,"result":"Hello world","session_id":"s-cursor","usage":{"inputTokens":10,"outputTokens":2}}',
    ]
    for (const line of lines) {
      const events = parseCursorAgentStreamObject(JSON.parse(line) as unknown, {
        priorAssistantPlainText: state.content,
      })
      expect(events).not.toBeNull()
      for (const e of events!) {
        applyClaudeStreamEvent(state, e)
      }
    }
    expect(state.content).toBe('Hello world')
    expect(state.usage_metadata.input_tokens).toBe(10)
    expect(state.usage_metadata.output_tokens).toBe(2)
    expect(state.response_metadata.session_id).toBe('s-cursor')
  })

  it('returns null for unrelated JSON', () => {
    expect(parseCursorAgentStreamObject({ foo: 1 })).toBeNull()
  })

  it('strips full-text assistant replay when it matches priorAssistantPlainText', () => {
    const prior =
      '\nHi.\n\nYou’re in the **react-block-editor** repo with some in-progress changes.'
    const replay = {
      type: 'assistant',
      session_id: '0819c959-c41c-465d-995b-8a42c6d6a425',
      message: {
        role: 'assistant',
        content: [
          {
            type: 'text',
            text: '\nHi.\n\nYou’re in the **react-block-editor** repo with some in-progress changes.',
          },
        ],
      },
    }
    const events = parseCursorAgentStreamObject(replay as unknown, {
      priorAssistantPlainText: prior,
    })
    expect(events?.some((e) => e.kind === 'assistant_text')).toBe(false)
    expect(events?.some((e) => e.kind === 'session')).toBe(true)
  })
})

describe('createCursorAgentStreamParser', () => {
  it('injects synthetic assistant_message_id when message has no id (Claude-style DB segments)', () => {
    const parser = createCursorAgentStreamParser()
    const line = {
      type: 'assistant',
      session_id: 's1',
      message: {
        role: 'assistant',
        content: [{ type: 'text', text: 'Before tools' }],
      },
    }
    const events = parser.parseLine(line as unknown)
    const ids = events?.filter((e) => e.kind === 'assistant_message_id')
    expect(ids).toHaveLength(1)
    expect(ids![0]).toMatchObject({
      kind: 'assistant_message_id',
      messageId: 'cursor-assist-0',
    })
  })

  it('does not inject when message.id is present', () => {
    const parser = createCursorAgentStreamParser()
    const line = {
      type: 'assistant',
      session_id: 's1',
      message: {
        id: 'real-msg-id',
        role: 'assistant',
        content: [{ type: 'text', text: 'Hi' }],
      },
    }
    const events = parser.parseLine(line as unknown)
    const ids = events?.filter((e) => e.kind === 'assistant_message_id')
    expect(ids).toEqual([
      { kind: 'assistant_message_id', messageId: 'real-msg-id' },
    ])
  })

  it('starts a new segment after tool_result (second assistant block gets cursor-assist-1)', () => {
    const parser = createCursorAgentStreamParser()
    parser.parseLine({
      type: 'assistant',
      session_id: 's1',
      message: {
        role: 'assistant',
        content: [{ type: 'text', text: 'A' }],
      },
    } as unknown)
    parser.parseLine({
      type: 'tool_call',
      subtype: 'completed',
      call_id: 't1',
      tool_call: {
        readToolCall: {
          args: { path: '/x' },
          result: {
            success: { content: 'out', isEmpty: false, exceededLimit: false },
          },
        },
      },
    } as unknown)
    const third = parser.parseLine({
      type: 'assistant',
      session_id: 's1',
      message: {
        role: 'assistant',
        content: [{ type: 'text', text: 'B' }],
      },
    } as unknown)
    const lastId = third?.filter((e) => e.kind === 'assistant_message_id').at(-1)
    expect(lastId).toMatchObject({
      kind: 'assistant_message_id',
      messageId: 'cursor-assist-1',
    })
  })
})

describe('Claude vs Cursor parser separation', () => {
  it('Claude parser does not infer Cursor-only camelCase usage tokens', () => {
    const line =
      '{"type":"result","subtype":"success","is_error":false,"result":"x","usage":{"inputTokens":99,"outputTokens":1}}'
    const events = parseClaudeCodeStreamObject(JSON.parse(line) as unknown)
    expect(events).not.toBeNull()
    const resultEv = events!.find((e) => e.kind === 'result')
    expect(resultEv?.kind).toBe('result')
    if (resultEv?.kind === 'result') {
      expect(resultEv.usage?.input_tokens).toBeUndefined()
      expect(resultEv.usage?.output_tokens).toBeUndefined()
    }
  })
})
