import { describe, expect, it, vi } from 'vitest'
import type { ModelConfig } from '@prisma/client'

vi.mock('@/api/lib/prisma', () => ({ prisma: {} }))

const { applyModelConfig } = await import('@/llm/services/model-config')

const synced = {
  code: 'qwen3:8b',
  provider: 'ollama',
  harness: 'none',
  features: ['text', 'tool'],
  contextLength: BigInt(64000),
}

function config(overrides: Partial<ModelConfig> = {}): ModelConfig {
  return {
    id: 'cfg-1',
    provider: 'ollama',
    code: 'qwen3:8b',
    enabled: true,
    overrideFeatures: false,
    features: [],
    contextLength: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

describe('applyModelConfig', () => {
  it('uses synced values when no config exists', () => {
    expect(applyModelConfig(synced, null)).toEqual({
      enabled: true,
      features: ['text', 'tool'],
      contextLength: 64000,
      configuredContextLength: null,
      config: null,
    })
  })

  it('keeps synced features unless overrideFeatures is set', () => {
    const result = applyModelConfig(synced, config({ features: ['vision'] }))
    expect(result.features).toEqual(['text', 'tool'])
  })

  it('applies feature and context length overrides', () => {
    const result = applyModelConfig(
      synced,
      config({
        overrideFeatures: true,
        features: ['text', 'vision'],
        contextLength: BigInt(131072),
      })
    )
    expect(result.features).toEqual(['text', 'vision'])
    expect(result.contextLength).toBe(131072)
    expect(result.configuredContextLength).toBe(131072)
  })

  it('reports disabled models', () => {
    expect(applyModelConfig(synced, config({ enabled: false })).enabled).toBe(
      false
    )
  })

  it('ignores config for harness models', () => {
    const result = applyModelConfig(
      { ...synced, harness: 'claude' },
      config({ enabled: false })
    )
    expect(result.enabled).toBe(true)
    expect(result.config).toBeNull()
  })
})
