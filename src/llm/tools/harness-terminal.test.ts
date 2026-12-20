import { describe, it, expect } from 'vitest'
import { buildHarnessCommand } from '@/llm/tools/harness-terminal'

describe('buildHarnessCommand', () => {
  it('omits --resume for new Claude sessions', () => {
    const cmd = buildHarnessCommand('claude', 'hello world', undefined)
    expect(cmd).toBe(
      'claude --dangerously-skip-permissions --verbose --print --output-format=stream-json "hello world"'
    )
    expect(cmd).not.toContain('--resume')
  })

  it('uses --resume with stored session id for Claude', () => {
    const sessionId = '156b06d2-5849-442b-96c4-1388c9de3390'
    const cmd = buildHarnessCommand('claude', 'second turn', sessionId)
    expect(cmd).toContain('--resume')
    expect(cmd).toContain(`"${sessionId}"`)
    expect(cmd).toContain('"second turn"')
    expect(cmd).not.toContain('--fork-session')
  })

  it('adds --fork-session when branching from a resumed Claude session', () => {
    const sessionId = '156b06d2-5849-442b-96c4-1388c9de3390'
    const cmd = buildHarnessCommand('claude', 'next prompt', {
      existingSessionId: sessionId,
      forkSession: true,
    })
    expect(cmd).toContain('--resume')
    expect(cmd).toContain(`"${sessionId}"`)
    expect(cmd).toContain('--fork-session')
    expect(cmd.indexOf('--fork-session')).toBeGreaterThan(
      cmd.indexOf('--resume')
    )
  })

  it('escapes double quotes in session id for shell', () => {
    const cmd = buildHarnessCommand('claude', 'x', 'evil"injection')
    expect(cmd).toContain('evil\\"injection')
  })

  it('builds Codex exec --json --full-auto for new sessions', () => {
    const cmd = buildHarnessCommand('codex', 'hello world', undefined)
    expect(cmd).toBe(
      'codex exec --json --full-auto "hello world"'
    )
  })

  it('builds Codex exec resume with session id and prompt', () => {
    const sessionId = '019d5689-7e80-7030-811d-ef78497c6e65'
    const cmd = buildHarnessCommand('codex', 'next turn', sessionId)
    expect(cmd).toContain('codex exec resume')
    expect(cmd).toContain('--json')
    expect(cmd).toContain('--full-auto')
    expect(cmd).toContain(`"${sessionId}"`)
    expect(cmd).toContain('"next turn"')
  })

  it('adds Claude --model and --effort when not auto', () => {
    const cmd = buildHarnessCommand('claude', 'hi', {
      model: 'qwen3.5:9b',
      thinkingEffort: 'medium',
    })
    expect(cmd).toContain('--model')
    expect(cmd).toContain('"qwen3.5:9b"')
    expect(cmd).toContain('--effort')
    expect(cmd).toContain('medium')
  })

  it('adds Codex -m and -c model_reasoning_effort when set', () => {
    const cmd = buildHarnessCommand('codex', 'hi', {
      model: 'gpt-5.3-codex',
      thinkingEffort: 'max',
    })
    expect(cmd).toContain('-m')
    expect(cmd).toContain('"gpt-5.3-codex"')
    expect(cmd).toContain('model_reasoning_effort=xhigh')
  })

  it('builds Cursor agent with stream-json, yolo, and --model when set', () => {
    const cmd = buildHarnessCommand('agent', 'hi', {
      model: 'qwen3.5:9b',
    })
    expect(cmd.startsWith('agent --print')).toBe(true)
    expect(cmd).toContain('--output-format=stream-json')
    expect(cmd).toContain('--stream-partial-output')
    expect(cmd).toContain('--yolo')
    expect(cmd).toContain('--trust')
    expect(cmd).toContain('--model')
    expect(cmd).toContain('"qwen3.5:9b"')
  })

  it('maps cursor_agent to the same CLI as agent', () => {
    const agentCmd = buildHarnessCommand('agent', 'hi', undefined)
    const cursorCmd = buildHarnessCommand('cursor_agent', 'hi', undefined)
    expect(cursorCmd).toBe(agentCmd)
  })

  it('passes --resume for Cursor agent when session id and not fork', () => {
    const sessionId = '0819c959-c41c-465d-995b-8a42c6d6a425'
    const cmd = buildHarnessCommand('cursor_agent', 'next', {
      existingSessionId: sessionId,
      forkSession: false,
    })
    expect(cmd).toContain('--resume')
    expect(cmd).toContain(`"${sessionId}"`)
  })

  it('omits --resume for Cursor agent when forkSession (no CLI fork)', () => {
    const sessionId = '0819c959-c41c-465d-995b-8a42c6d6a425'
    const cmd = buildHarnessCommand('cursor_agent', 'next', {
      existingSessionId: sessionId,
      forkSession: true,
    })
    expect(cmd).not.toContain('--resume')
  })

  it('builds OpenCode run --format=json --thinking for new sessions', () => {
    const cmd = buildHarnessCommand('opencode', 'hi', undefined)
    expect(cmd).toBe('opencode run --format=json --thinking --auto "hi"')
  })

  it('puts the OpenCode variant in the -m model reference', () => {
    const cmd = buildHarnessCommand('opencode', 'hi', {
      model: 'ollama/qwen3.5:9b',
      thinkingEffort: 'high',
    })
    expect(cmd).toBe(
      'opencode run --format=json --thinking --auto -m "ollama/qwen3.5:9b#high" "hi"'
    )
    expect(cmd).not.toContain('--variant')
  })

  it('passes the OpenCode model without a variant when effort is auto', () => {
    const cmd = buildHarnessCommand('opencode', 'hi', {
      model: 'ollama/qwen3.5:9b',
      thinkingEffort: 'auto',
    })
    expect(cmd).toBe(
      'opencode run --format=json --thinking --auto -m "ollama/qwen3.5:9b" "hi"'
    )
  })

  it('skips the OpenCode variant when the model is auto', () => {
    const cmd = buildHarnessCommand('opencode', 'hi', {
      thinkingEffort: 'high',
    })
    expect(cmd).toBe('opencode run --format=json --thinking --auto "hi"')
  })

  it('passes OpenCode -s for resumed session', () => {
    const sessionId = 'ses_2a7d1676cffebxZuneOOch9I1I'
    const cmd = buildHarnessCommand('opencode', 'next turn', {
      existingSessionId: sessionId,
    })
    expect(cmd).toContain('-s')
    expect(cmd).toContain(`"${sessionId}"`)
    expect(cmd).not.toContain('--fork')
  })

  it('passes OpenCode --fork with -s when branching', () => {
    const sessionId = 'ses_2a7d1676cffebxZuneOOch9I1I'
    const cmd = buildHarnessCommand('opencode', 'next', {
      existingSessionId: sessionId,
      forkSession: true,
    })
    expect(cmd).toContain('-s')
    expect(cmd).toContain('--fork')
  })

  it('builds Gemini stream-json yolo prompt for new sessions', () => {
    const cmd = buildHarnessCommand('gemini', 'Hi', undefined)
    expect(cmd).toBe(
      'gemini --yolo --output-format=stream-json --prompt "Hi"'
    )
  })

  it('adds Gemini -m and -r when model and session are set', () => {
    const cmd = buildHarnessCommand('gemini', 'next', {
      model: 'gemini-3-flash-preview',
      existingSessionId: 'd0300b7c-5f0d-405b-9367-cd228327b42f',
    })
    expect(cmd).toContain('gemini --yolo')
    expect(cmd).toContain('--output-format=stream-json')
    expect(cmd).toContain('-m')
    expect(cmd).toContain('gemini-3-flash-preview')
    expect(cmd).toContain('-r')
    expect(cmd).toContain('d0300b7c-5f0d-405b-9367-cd228327b42f')
    expect(cmd).toContain('--prompt')
    expect(cmd).toContain('"next"')
  })
})
