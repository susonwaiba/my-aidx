import { describe, it, expect } from 'vitest'
import { buildHarnessCommand } from '@/llm/tools/harness-terminal'

describe('buildHarnessCommand', () => {
  it('omits --resume for new Claude sessions', () => {
    const cmd = buildHarnessCommand('claude', 'hello world', undefined)
    expect(cmd).toBe(
      'claude --verbose --print --output-format=stream-json "hello world"'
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
})
