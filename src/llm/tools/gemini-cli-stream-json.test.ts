import { describe, it, expect } from 'vitest'
import {
  applyClaudeStreamEvent,
  createEmptyLlmHiResponse,
} from '@/llm/tools/claude-code-stream-json'
import {
  createGeminiStreamParser,
  extractFirstBalancedJsonFromLine,
} from '@/llm/tools/gemini-cli-stream-json'

describe('createGeminiStreamParser', () => {
  it('returns null for non-Gemini JSON', () => {
    const p = createGeminiStreamParser()
    expect(p.parseLine({ type: 'assistant' })).toBeNull()
    expect(p.parseLine(null)).toBeNull()
  })

  it('maps init to session', () => {
    const p = createGeminiStreamParser()
    expect(
      p.parseLine({
        type: 'init',
        session_id: 'd0300b7c-5f0d-405b-9367-cd228327b42f',
        model: 'gemini-3-flash-preview',
      })
    ).toEqual([
      {
        kind: 'session',
        sessionId: 'd0300b7c-5f0d-405b-9367-cd228327b42f',
        model: 'gemini-3-flash-preview',
      },
    ])
  })

  it('ignores user role messages', () => {
    const p = createGeminiStreamParser()
    expect(
      p.parseLine({
        type: 'message',
        role: 'user',
        content: 'Hi',
      })
    ).toEqual([])
  })

  it('streams assistant deltas with one segment opener then text chunks', () => {
    const p = createGeminiStreamParser()
    expect(
      p.parseLine({
        type: 'message',
        role: 'assistant',
        content: 'Hello',
        delta: true,
      })
    ).toEqual([
      { kind: 'assistant_message_id', messageId: 'gemini-assist-0' },
      { kind: 'assistant_text', text: 'Hello' },
    ])
    expect(
      p.parseLine({
        type: 'message',
        role: 'assistant',
        content: ' world',
        delta: true,
      })
    ).toEqual([{ kind: 'assistant_text', text: ' world' }])
  })

  it('maps tool_use and tool_result', () => {
    const p = createGeminiStreamParser()
    p.parseLine({
      type: 'message',
      role: 'assistant',
      content: 'Reading.',
      delta: true,
    })
    expect(
      p.parseLine({
        type: 'tool_use',
        tool_name: 'read_file',
        tool_id: 'read_file_1',
        parameters: { file_path: 'README.md' },
      })
    ).toEqual([
      {
        kind: 'tool_use',
        id: 'read_file_1',
        name: 'read_file',
        input: { file_path: 'README.md' },
      },
    ])
    expect(
      p.parseLine({
        type: 'tool_result',
        tool_id: 'read_file_1',
        status: 'success',
        output: 'ok',
      })
    ).toEqual([
      {
        kind: 'tool_result',
        toolUseId: 'read_file_1',
        content: 'ok',
        isError: false,
      },
    ])
  })

  it('treats tool_result with empty output as success (Gemini stream)', () => {
    const p = createGeminiStreamParser()
    expect(
      p.parseLine({
        type: 'tool_result',
        tool_id: 'read_file_1',
        status: 'success',
        output: '',
      })
    ).toMatchObject([{ kind: 'tool_result', isError: false }])
  })

  it('treats missing tool_result status as success', () => {
    const p = createGeminiStreamParser()
    expect(
      p.parseLine({
        type: 'tool_result',
        tool_id: 't1',
        output: '',
      })
    ).toMatchObject([{ kind: 'tool_result', isError: false }])
  })

  it('accepts camelCase toolId and SUCCESS status', () => {
    const p = createGeminiStreamParser()
    expect(
      p.parseLine({
        type: 'tool_result',
        toolId: 'x1',
        status: 'SUCCESS',
        output: 'done',
      })
    ).toEqual([
      {
        kind: 'tool_result',
        toolUseId: 'x1',
        content: 'done',
        isError: false,
      },
    ])
  })

  it('opens a new assistant segment after tool_result', () => {
    const p = createGeminiStreamParser()
    p.parseLine({
      type: 'message',
      role: 'assistant',
      content: 'A',
      delta: true,
    })
    p.parseLine({
      type: 'tool_result',
      tool_id: 't1',
      status: 'success',
      output: '',
    })
    expect(
      p.parseLine({
        type: 'message',
        role: 'assistant',
        content: 'B',
        delta: true,
      })
    ).toEqual([
      { kind: 'assistant_message_id', messageId: 'gemini-assist-1' },
      { kind: 'assistant_text', text: 'B' },
    ])
  })

  it('maps result stats to usage and flags error status', () => {
    const p = createGeminiStreamParser()
    const ev = p.parseLine({
      type: 'result',
      status: 'success',
      stats: {
        total_tokens: 100,
        input_tokens: 90,
        output_tokens: 10,
        cached: 5,
        duration_ms: 1200,
        models: { 'gemini-3-flash': { input_tokens: 90 } },
      },
    })
    expect(ev?.[0]).toMatchObject({
      kind: 'result',
      usage: {
        input_tokens: 90,
        output_tokens: 10,
        cache_read_input_tokens: 5,
      },
      isError: false,
      durationMs: 1200,
    })
    expect(
      (ev?.[0] as { kind: 'result'; modelUsage?: unknown }).modelUsage
    ).toEqual({ 'gemini-3-flash': { input_tokens: 90 } })
  })

  it('folds a short stream via applyClaudeStreamEvent', () => {
    const p = createGeminiStreamParser()
    const state = createEmptyLlmHiResponse('harness-pending-test')
    const lines = [
      { type: 'init', session_id: 'sid-1', model: 'gemini-3-flash-preview' },
      {
        type: 'message',
        role: 'assistant',
        content: 'Hi',
        delta: true,
      },
      {
        type: 'result',
        status: 'success',
        stats: { input_tokens: 1, output_tokens: 2, cached: 0 },
      },
    ]
    for (const line of lines) {
      const events = p.parseLine(line)
      expect(events).not.toBeNull()
      for (const e of events ?? []) {
        applyClaudeStreamEvent(state, e)
      }
    }
    expect(state.response_metadata.session_id).toBe('sid-1')
    expect(state.content).toBe('Hi')
    expect(state.usage_metadata.input_tokens).toBe(1)
    expect(state.usage_metadata.output_tokens).toBe(2)
  })
})

describe('extractFirstBalancedJsonFromLine', () => {
  it('pulls JSON after log prefix on the same line', () => {
    const prefix =
      'Skill conflict detected: "x".'
    const json =
      '{"type":"init","session_id":"abc","model":"m"}'
    const extracted = extractFirstBalancedJsonFromLine(prefix + json)
    expect(extracted).toBe(json)
    expect(JSON.parse(extracted!).type).toBe('init')
  })
})
