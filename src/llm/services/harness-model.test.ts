import { beforeEach, describe, expect, it, vi } from 'vitest'

const findFirst = vi.fn()
vi.mock('@/api/lib/prisma', () => ({ prisma: { model: { findFirst } } }))

const { harnessCliModelName, resolveHarnessCliModel } =
  await import('@/llm/services/harness-model')

const ROW_ID = '07602eb6-6c7d-4f2f-bff8-a3c735aa5eb1'

describe('harnessCliModelName', () => {
  it('joins provider and code for OpenCode', () => {
    expect(
      harnessCliModelName('opencode', {
        provider: 'ollama',
        code: 'qwen3.5:9b',
      })
    ).toBe('ollama/qwen3.5:9b')
    expect(
      harnessCliModelName('opencode', {
        provider: 'nvidia',
        code: 'openai/gpt-oss-120b',
      })
    ).toBe('nvidia/openai/gpt-oss-120b')
  })

  it('uses the code for Codex and Cursor', () => {
    expect(
      harnessCliModelName('codex', { provider: 'codex', code: 'gpt-5.5' })
    ).toBe('gpt-5.5')
    expect(
      harnessCliModelName('cursor_agent', {
        provider: 'cursor_agent',
        code: 'auto',
      })
    ).toBe('auto')
  })
})

describe('resolveHarnessCliModel', () => {
  beforeEach(() => {
    findFirst.mockReset()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('returns undefined for auto without a lookup', async () => {
    expect(await resolveHarnessCliModel('opencode', undefined)).toBeUndefined()
    expect(await resolveHarnessCliModel('opencode', 'auto')).toBeUndefined()
    expect(findFirst).not.toHaveBeenCalled()
  })

  it('maps a row id to the CLI model name', async () => {
    findFirst.mockResolvedValue({
      code: 'big-pickle',
      provider: 'opencode',
      harness: 'opencode',
    })
    expect(await resolveHarnessCliModel('opencode', ROW_ID)).toBe(
      'opencode/big-pickle'
    )
  })

  it('ignores a model from another harness', async () => {
    findFirst.mockResolvedValue({
      code: 'gpt-5.5',
      provider: 'codex',
      harness: 'codex',
    })
    expect(await resolveHarnessCliModel('opencode', ROW_ID)).toBeUndefined()
  })

  it('ignores a row id that no longer exists', async () => {
    findFirst.mockResolvedValue(null)
    expect(await resolveHarnessCliModel('codex', ROW_ID)).toBeUndefined()
  })

  it('passes an older CLI name through unchanged', async () => {
    expect(await resolveHarnessCliModel('opencode', 'ollama/qwen3.5:9b')).toBe(
      'ollama/qwen3.5:9b'
    )
    expect(findFirst).not.toHaveBeenCalled()
  })
})
