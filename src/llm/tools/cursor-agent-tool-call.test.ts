import { describe, it, expect } from 'vitest'
import {
  applyClaudeStreamEvent,
  createEmptyLlmHiResponse,
} from '@/llm/tools/claude-code-stream-json'
import {
  CURSOR_AGENT_READ_TOOL_NAME,
  CURSOR_AGENT_SHELL_TOOL_NAME,
  parseCursorAgentToolCall,
} from '@/llm/tools/cursor-agent-tool-call'
import { parseCursorAgentStreamObject } from '@/llm/tools/cursor-agent-stream-json'

describe('parseCursorAgentToolCall', () => {
  it('returns null for non-tool_call types', () => {
    expect(parseCursorAgentToolCall({ type: 'assistant' })).toBeNull()
  })

  it('maps tool_call started to tool_use (doc git commit shape)', () => {
    const data = {
      type: 'tool_call',
      subtype: 'started',
      call_id: 'tool_e39e3f28-b4f4-4967-a05f-7f608b52c89',
      session_id: '09464526-8f39-4b38-beda-0fc8079a251d',
      tool_call: {
        shellToolCall: {
          args: {
            command: 'cd /repo && git status',
            toolCallId: 'tool_e39e3f28-b4f4-4967-a05f-7f608b52c89',
          },
          description: 'Show git status',
        },
      },
    }
    const events = parseCursorAgentToolCall(data)
    expect(events).not.toBeNull()
    const tu = events!.find((e) => e.kind === 'tool_use')
    expect(tu?.kind).toBe('tool_use')
    if (tu?.kind === 'tool_use') {
      expect(tu.id).toBe('tool_e39e3f28-b4f4-4967-a05f-7f608b52c89')
      expect(tu.name).toBe(CURSOR_AGENT_SHELL_TOOL_NAME)
      expect(tu.input.command).toBe('cd /repo && git status')
      expect(tu.input.description).toBe('Show git status')
    }
  })

  it('maps tool_call completed to tool_use + tool_result with stdout', () => {
    const data = {
      type: 'tool_call',
      subtype: 'completed',
      call_id: 'tool_commit',
      session_id: 's1',
      tool_call: {
        shellToolCall: {
          args: { command: 'git commit -m test' },
          description: 'Commit',
          result: {
            success: {
              stdout: '[main abc] commit msg\n',
              stderr: '',
              exitCode: 0,
            },
          },
        },
      },
    }
    const events = parseCursorAgentToolCall(data)
    const tr = events!.find((e) => e.kind === 'tool_result')
    expect(tr?.kind).toBe('tool_result')
    if (tr?.kind === 'tool_result') {
      expect(tr.toolUseId).toBe('tool_commit')
      expect(tr.content).toContain('[main abc]')
      expect(tr.isError).toBe(false)
    }
  })

  it('maps readToolCall started/completed (doc/cursor-agent-hi-console.md)', () => {
    const started = {
      type: 'tool_call',
      subtype: 'started',
      call_id: 'tool_b49a0a68-50cc-4f18-8548-20cca249c1b',
      session_id: 'd6cd428f-36ff-4f08-9093-2fd46495f8be',
      tool_call: {
        readToolCall: {
          args: { path: '/home/suson/me/aidx/README.md' },
        },
      },
    }
    const startedEv = parseCursorAgentToolCall(started)
    const tu = startedEv!.find((e) => e.kind === 'tool_use')
    expect(tu?.kind).toBe('tool_use')
    if (tu?.kind === 'tool_use') {
      expect(tu.name).toBe(CURSOR_AGENT_READ_TOOL_NAME)
      expect(tu.input.path).toBe('/home/suson/me/aidx/README.md')
    }

    const completed = {
      type: 'tool_call',
      subtype: 'completed',
      call_id: 'tool_b49a0a68-50cc-4f18-8548-20cca249c1b',
      tool_call: {
        readToolCall: {
          args: { path: '/home/suson/me/aidx/README.md' },
          result: {
            success: {
              content: '# bun-react-tailwind-template\n\nTo install',
              isEmpty: false,
              exceededLimit: false,
            },
          },
        },
      },
    }
    const doneEv = parseCursorAgentToolCall(completed)
    const tr = doneEv!.find((e) => e.kind === 'tool_result')
    expect(tr?.kind).toBe('tool_result')
    if (tr?.kind === 'tool_result') {
      expect(tr.content).toContain('bun-react-tailwind-template')
      expect(tr.isError).toBe(false)
    }
  })

  it('returns null for tool_call with unknown tool_call variant', () => {
    expect(
      parseCursorAgentToolCall({
        type: 'tool_call',
        subtype: 'started',
        call_id: 't1',
        tool_call: { someFutureToolCall: { args: {} } },
      } as Record<string, unknown>)
    ).toBeNull()
  })

  it('marks tool_result isError when exitCode is non-zero', () => {
    const data = {
      type: 'tool_call',
      subtype: 'completed',
      call_id: 't1',
      tool_call: {
        shellToolCall: {
          args: { command: 'false' },
          result: {
            success: { stdout: '', stderr: 'nope', exitCode: 1 },
          },
        },
      },
    }
    const events = parseCursorAgentToolCall(data)
    const tr = events!.find((e) => e.kind === 'tool_result')
    if (tr?.kind === 'tool_result') {
      expect(tr.isError).toBe(true)
    }
  })
})

describe('parseCursorAgentStreamObject tool_call integration', () => {
  it('routes tool_call through main parser', () => {
    const data = {
      type: 'tool_call',
      subtype: 'started',
      call_id: 'tool_x',
      tool_call: {
        shellToolCall: {
          args: { command: 'ls' },
          description: 'List',
        },
      },
    }
    const events = parseCursorAgentStreamObject(data as unknown)
    expect(events?.some((e) => e.kind === 'tool_use')).toBe(true)
  })

  it('folds Read tool into llm state like shell', () => {
    const state = createEmptyLlmHiResponse('h-pending-read')
    const started = {
      type: 'tool_call',
      subtype: 'started',
      call_id: 'tool_read_1',
      tool_call: {
        readToolCall: { args: { path: '/tmp/a.md' } },
      },
    }
    const completed = {
      type: 'tool_call',
      subtype: 'completed',
      call_id: 'tool_read_1',
      tool_call: {
        readToolCall: {
          args: { path: '/tmp/a.md' },
          result: {
            success: {
              content: 'body\n',
              isEmpty: false,
              exceededLimit: false,
            },
          },
        },
      },
    }
    for (const line of [started, completed]) {
      const ev = parseCursorAgentStreamObject(line as unknown)
      for (const e of ev ?? []) {
        applyClaudeStreamEvent(state, e)
      }
    }
    expect(state.tool_calls).toHaveLength(1)
    expect(state.tool_calls[0].name).toBe(CURSOR_AGENT_READ_TOOL_NAME)
    expect(state.tool_calls[0].output).toContain('body')
  })

  it('folds shell tool into llm state like Claude stream', () => {
    const state = createEmptyLlmHiResponse('h-pending')
    const started = {
      type: 'tool_call',
      subtype: 'started',
      call_id: 'c1',
      tool_call: {
        shellToolCall: { args: { command: 'echo a' }, description: 'echo' },
      },
    }
    const completed = {
      type: 'tool_call',
      subtype: 'completed',
      call_id: 'c1',
      tool_call: {
        shellToolCall: {
          args: { command: 'echo a' },
          result: { success: { stdout: 'a\n', stderr: '', exitCode: 0 } },
        },
      },
    }
    for (const line of [started, completed]) {
      const ev = parseCursorAgentStreamObject(line as unknown)
      for (const e of ev ?? []) {
        applyClaudeStreamEvent(state, e)
      }
    }
    expect(state.tool_calls).toHaveLength(1)
    expect(state.tool_calls[0].name).toBe(CURSOR_AGENT_SHELL_TOOL_NAME)
    expect(state.tool_calls[0].output).toContain('a')
  })
})
