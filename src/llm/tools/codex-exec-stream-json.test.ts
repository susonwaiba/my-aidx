import { describe, it, expect } from 'vitest'
import {
  applyClaudeStreamEvent,
  createEmptyLlmHiResponse,
} from '@/llm/tools/claude-code-stream-json'
import { createCodexStreamParser } from '@/llm/tools/codex-exec-stream-json'

describe('createCodexStreamParser', () => {
  it('returns null for non-Codex JSON', () => {
    const p = createCodexStreamParser()
    expect(p.parseLine({ type: 'assistant' })).toBeNull()
    expect(p.parseLine(null)).toBeNull()
  })

  it('maps thread.started to session', () => {
    const p = createCodexStreamParser()
    const line = {
      type: 'thread.started',
      thread_id: '019d5689-7e80-7030-811d-ef78497c6e65',
    }
    const ev = p.parseLine(line)
    expect(ev).toEqual([
      {
        kind: 'session',
        sessionId: '019d5689-7e80-7030-811d-ef78497c6e65',
      },
    ])
  })

  it('maps turn.started to assistant_message_id per turn', () => {
    const p = createCodexStreamParser()
    expect(p.parseLine({ type: 'turn.started' })).toEqual([
      { kind: 'assistant_message_id', messageId: 'codex-turn-0' },
    ])
    expect(p.parseLine({ type: 'turn.started' })).toEqual([
      { kind: 'assistant_message_id', messageId: 'codex-turn-1' },
    ])
  })

  it('maps reasoning and first agent_message (text only after turn.started)', () => {
    const p = createCodexStreamParser()
    p.parseLine({ type: 'turn.started' })
    expect(
      p.parseLine({
        type: 'item.completed',
        item: {
          id: 'item_0',
          type: 'reasoning',
          text: 'Thinking.',
        },
      })
    ).toEqual([{ kind: 'assistant_thinking', text: 'Thinking.' }])

    expect(
      p.parseLine({
        type: 'item.completed',
        item: {
          id: 'item_1',
          type: 'agent_message',
          text: 'Hi there!',
        },
      })
    ).toEqual([{ kind: 'assistant_text', text: 'Hi there!' }])
  })

  it('opens a new segment after tool completion before reasoning (OpenCode step–like)', () => {
    const p = createCodexStreamParser()
    p.parseLine({ type: 'turn.started' })
    p.parseLine({
      type: 'item.completed',
      item: { id: 'item_0', type: 'reasoning', text: 'Plan.' },
    })
    p.parseLine({
      type: 'item.completed',
      item: {
        id: 'item_1',
        type: 'command_execution',
        command: 'true',
        aggregated_output: '',
        exit_code: 0,
        status: 'completed',
      },
    })
    expect(
      p.parseLine({
        type: 'item.completed',
        item: { id: 'item_2', type: 'reasoning', text: 'After tool.' },
      })
    ).toEqual([
      { kind: 'assistant_message_id', messageId: 'item_2' },
      { kind: 'assistant_thinking', text: 'After tool.' },
    ])
  })

  it('maps command_execution started and completed', () => {
    const p = createCodexStreamParser()
    const started = {
      type: 'item.started',
      item: {
        id: 'item_1',
        type: 'command_execution',
        command: "/usr/bin/bash -lc 'git status'",
        aggregated_output: '',
        exit_code: null,
        status: 'in_progress',
      },
    }
    expect(p.parseLine(started)).toEqual([
      {
        kind: 'tool_use',
        id: 'item_1',
        name: 'command_execution',
        input: { command: "/usr/bin/bash -lc 'git status'" },
      },
    ])

    const completed = {
      type: 'item.completed',
      item: {
        id: 'item_1',
        type: 'command_execution',
        command: "/usr/bin/bash -lc 'git status'",
        aggregated_output: 'On branch main\n',
        exit_code: 0,
        status: 'completed',
      },
    }
    expect(p.parseLine(completed)).toEqual([
      {
        kind: 'tool_use',
        id: 'item_1',
        name: 'command_execution',
        input: { command: "/usr/bin/bash -lc 'git status'" },
      },
      {
        kind: 'tool_result',
        toolUseId: 'item_1',
        content: 'On branch main\n',
        isError: false,
      },
    ])
  })

  it('marks tool_result isError when exit_code is non-zero', () => {
    const p = createCodexStreamParser()
    const completed = {
      type: 'item.completed',
      item: {
        id: 'item_x',
        type: 'command_execution',
        command: 'false',
        aggregated_output: 'failed',
        exit_code: 1,
        status: 'completed',
      },
    }
    const ev = p.parseLine(completed)
    expect(ev?.[1]).toMatchObject({
      kind: 'tool_result',
      isError: true,
    })
  })

  it('maps turn.completed usage to result', () => {
    const p = createCodexStreamParser()
    const turn = {
      type: 'turn.completed',
      usage: {
        input_tokens: 9048,
        cached_input_tokens: 0,
        output_tokens: 44,
      },
    }
    const ev = p.parseLine(turn)
    expect(ev?.[0]).toMatchObject({
      kind: 'result',
      usage: {
        input_tokens: 9048,
        output_tokens: 44,
        cache_read_input_tokens: 0,
      },
    })
  })

  it('folds a short stream into LlmHiLikeResponse via applyClaudeStreamEvent', () => {
    const p = createCodexStreamParser()
    const state = createEmptyLlmHiResponse('harness-pending-test')
    const lines = [
      { type: 'thread.started', thread_id: 'tid-1' },
      { type: 'turn.started' },
      { type: 'item.completed', item: { id: 'i0', type: 'agent_message', text: 'Hello' } },
      {
        type: 'turn.completed',
        usage: { input_tokens: 1, cached_input_tokens: 0, output_tokens: 2 },
      },
    ]
    for (const line of lines) {
      const events = p.parseLine(line)
      expect(events).not.toBeNull()
      for (const e of events ?? []) {
        applyClaudeStreamEvent(state, e)
      }
    }
    expect(state.response_metadata.session_id).toBe('tid-1')
    expect(state.content).toBe('Hello')
    expect(state.usage_metadata.input_tokens).toBe(1)
    expect(state.usage_metadata.output_tokens).toBe(2)
  })

  it('splits a second agent_message in the same turn with a new assistant_message_id', () => {
    const p = createCodexStreamParser()
    p.parseLine({ type: 'turn.started' })
    expect(
      p.parseLine({
        type: 'item.completed',
        item: { id: 'a', type: 'agent_message', text: 'First' },
      })
    ).toEqual([{ kind: 'assistant_text', text: 'First' }])
    expect(
      p.parseLine({
        type: 'item.completed',
        item: { id: 'b', type: 'agent_message', text: 'Second' },
      })
    ).toEqual([
      { kind: 'assistant_message_id', messageId: 'b' },
      { kind: 'assistant_text', text: 'Second' },
    ])
  })

  it('starts a new segment on each turn.started (multi-turn exec)', () => {
    const p = createCodexStreamParser()
    expect(p.parseLine({ type: 'turn.started' })).toEqual([
      { kind: 'assistant_message_id', messageId: 'codex-turn-0' },
    ])
    p.parseLine({
      type: 'item.completed',
      item: { id: 'm1', type: 'agent_message', text: 'Turn0 reply' },
    })
    expect(p.parseLine({ type: 'turn.started' })).toEqual([
      { kind: 'assistant_message_id', messageId: 'codex-turn-1' },
    ])
    expect(
      p.parseLine({
        type: 'item.completed',
        item: { id: 'm2', type: 'agent_message', text: 'Turn1 reply' },
      })
    ).toEqual([{ kind: 'assistant_text', text: 'Turn1 reply' }])
  })
})
