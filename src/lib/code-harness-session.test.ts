import { describe, expect, it } from 'vitest'
import { CodeHarness } from '@/context/app'
import {
  harnessModelForHarness,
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

describe('harnessModelForHarness', () => {
  const models = [
    { id: 'm-opencode', harness: 'opencode' },
    { id: 'm-codex', harness: 'codex' },
  ]

  it('keeps a model that belongs to the harness', () => {
    expect(
      harnessModelForHarness('m-opencode', models, CodeHarness.OPENCODE)
    ).toBe('m-opencode')
  })

  it('drops a model from another harness', () => {
    expect(
      harnessModelForHarness('m-codex', models, CodeHarness.OPENCODE)
    ).toBeUndefined()
  })

  it('drops auto and unknown ids', () => {
    expect(
      harnessModelForHarness('auto', models, CodeHarness.OPENCODE)
    ).toBeUndefined()
    expect(
      harnessModelForHarness(undefined, models, CodeHarness.OPENCODE)
    ).toBeUndefined()
    expect(
      harnessModelForHarness('gone', models, CodeHarness.OPENCODE)
    ).toBeUndefined()
  })
})
