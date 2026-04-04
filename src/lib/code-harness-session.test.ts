import { describe, expect, it } from 'vitest'
import { CodeHarness } from '@/context/chat-session'
import {
  coerceCodeHarnessId,
  effectiveCodeHarnessForChat,
  isChatHarnessLocked,
  isHarnessSessionAuto,
  mapEffortToCodexReasoningEffort,
} from '@/lib/code-harness-session'

describe('code-harness-session', () => {
  it('treats undefined, empty, and auto as auto', () => {
    expect(isHarnessSessionAuto(undefined)).toBe(true)
    expect(isHarnessSessionAuto('')).toBe(true)
    expect(isHarnessSessionAuto('auto')).toBe(true)
    expect(isHarnessSessionAuto('sonnet')).toBe(false)
  })

  it('maps max effort to xhigh for Codex config', () => {
    expect(mapEffortToCodexReasoningEffort('max')).toBe('xhigh')
    expect(mapEffortToCodexReasoningEffort('medium')).toBe('medium')
  })

  it('coerces known harness ids only', () => {
    expect(coerceCodeHarnessId('gemini')).toBe('gemini')
    expect(coerceCodeHarnessId(undefined)).toBeUndefined()
    expect(coerceCodeHarnessId('')).toBeUndefined()
    expect(coerceCodeHarnessId('nope')).toBeUndefined()
    expect(coerceCodeHarnessId(1)).toBeUndefined()
  })

  it('isChatHarnessLocked when chat has harness or session id', () => {
    expect(isChatHarnessLocked(undefined)).toBe(false)
    expect(isChatHarnessLocked(null)).toBe(false)
    expect(isChatHarnessLocked({ codeHarness: null, harnessSessionId: null })).toBe(
      false
    )
    expect(
      isChatHarnessLocked({ codeHarness: 'gemini', harnessSessionId: null })
    ).toBe(true)
    expect(
      isChatHarnessLocked({ codeHarness: null, harnessSessionId: 'sess-1' })
    ).toBe(true)
    expect(
      isChatHarnessLocked({ codeHarness: 'nope', harnessSessionId: null })
    ).toBe(false)
  })

  it('effectiveCodeHarnessForChat prefers chat storage', () => {
    expect(
      effectiveCodeHarnessForChat(
        { codeHarness: 'codex' },
        CodeHarness.CLAUDE
      )
    ).toBe(CodeHarness.CODEX)
    expect(
      effectiveCodeHarnessForChat(undefined, CodeHarness.GEMINI)
    ).toBe(CodeHarness.GEMINI)
    expect(effectiveCodeHarnessForChat(undefined, undefined)).toBe(
      CodeHarness.CLAUDE
    )
  })
})
