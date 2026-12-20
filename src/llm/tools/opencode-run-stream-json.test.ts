import { describe, it, expect } from 'vitest'
import { parseOpencodeRunStreamObject } from '@/llm/tools/opencode-run-stream-json'

describe('parseOpencodeRunStreamObject', () => {
  it('returns null for non-objects', () => {
    expect(parseOpencodeRunStreamObject(null)).toBeNull()
    expect(parseOpencodeRunStreamObject('x')).toBeNull()
  })

  it('parses step_start into session and assistant_message_id', () => {
    const line = {
      type: 'step_start',
      timestamp: 1775300837138,
      sessionID: 'ses_2a7d3e7d0ffefgASjaApS7RGjr',
      part: {
        id: 'prt_d582cff0f0018MjikvkBSznxLy',
        messageID: 'msg_d582c1896001O36IjZM4OUuIKV',
        sessionID: 'ses_2a7d3e7d0ffefgASjaApS7RGjr',
        snapshot: '8c7d2987b99e1ae46f7cd6dd400a6c7fd5e99a4f',
        type: 'step-start',
      },
    }
    const events = parseOpencodeRunStreamObject(line)
    expect(events).not.toBeNull()
    expect(events).toEqual([
      { kind: 'session', sessionId: 'ses_2a7d3e7d0ffefgASjaApS7RGjr' },
      {
        kind: 'assistant_message_id',
        messageId: 'msg_d582c1896001O36IjZM4OUuIKV',
      },
    ])
  })

  it('parses reasoning and text', () => {
    expect(
      parseOpencodeRunStreamObject({
        type: 'reasoning',
        part: { type: 'reasoning', text: 'think' },
      })
    ).toEqual([{ kind: 'assistant_thinking', text: 'think' }])

    expect(
      parseOpencodeRunStreamObject({
        type: 'text',
        part: { type: 'text', text: 'Hello' },
      })
    ).toEqual([{ kind: 'assistant_text', text: 'Hello' }])
  })

  it('reads the call id from part.id in OpenCode v2.6+ tool_use', () => {
    const line = {
      type: 'tool_use',
      sessionID: 'ses_x',
      part: {
        partID: 'prt_291ab32e90015WUD1jczRxxk4m',
        type: 'tool',
        id: 'call_4mbh4rv9',
        tool: 'read',
        state: {
          status: 'completed',
          input: { path: 'package.json' },
          output: 'Read file package.json',
        },
      },
    }
    expect(parseOpencodeRunStreamObject(line)).toEqual([
      {
        kind: 'tool_use',
        id: 'call_4mbh4rv9',
        name: 'read',
        input: { path: 'package.json' },
      },
      {
        kind: 'tool_result',
        toolUseId: 'call_4mbh4rv9',
        content: 'Read file package.json',
        isError: false,
      },
    ])
  })

  it('turns an error event into an error result', () => {
    const line = {
      type: 'error',
      sessionID: '',
      error: { type: 'unknown', message: 'Invalid model reference: x' },
    }
    expect(parseOpencodeRunStreamObject(line)).toEqual([
      {
        kind: 'result',
        sessionId: undefined,
        resultText: 'OpenCode error: Invalid model reference: x',
        stopReason: 'error',
        isError: true,
      },
    ])
  })

  it('ignores retry events', () => {
    expect(
      parseOpencodeRunStreamObject({
        type: 'retry',
        sessionID: 'ses_x',
        attempt: 2,
        error: { type: 'provider.transport', message: 'Timed out' },
      })
    ).toEqual([])
  })

  it('parses completed tool_use with tool_result', () => {
    const line = {
      type: 'tool_use',
      sessionID: 'ses_x',
      part: {
        type: 'tool',
        tool: 'read',
        callID: 'call_y8k9487y',
        state: {
          status: 'completed',
          input: { filePath: '/home/suson/me/aidx/README.md' },
          output: '<path>/readme</path>',
        },
      },
    }
    const events = parseOpencodeRunStreamObject(line)
    expect(events).toEqual([
      {
        kind: 'tool_use',
        id: 'call_y8k9487y',
        name: 'read',
        input: { filePath: '/home/suson/me/aidx/README.md' },
      },
      {
        kind: 'tool_result',
        toolUseId: 'call_y8k9487y',
        content: '<path>/readme</path>',
        isError: false,
      },
    ])
  })

  it('parses step_finish with token usage', () => {
    const events = parseOpencodeRunStreamObject({
      type: 'step_finish',
      sessionID: 'ses_x',
      part: {
        type: 'step-finish',
        reason: 'stop',
        messageID: 'msg_1',
        tokens: {
          total: 14562,
          input: 14532,
          output: 30,
          reasoning: 0,
          cache: { write: 0, read: 0 },
        },
        cost: 0,
      },
    })
    expect(events).toEqual([
      {
        kind: 'result',
        sessionId: 'ses_x',
        stopReason: 'stop',
        usage: {
          input_tokens: 14532,
          output_tokens: 30,
          cache_read_input_tokens: 0,
          cache_creation_input_tokens: 0,
        },
      },
    ])
  })
})
