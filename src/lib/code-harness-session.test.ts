import { describe, expect, it } from 'vitest'
import {
  coerceCodeHarnessId,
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
})
