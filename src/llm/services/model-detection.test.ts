import { describe, expect, it } from 'vitest'
import {
  featuresFromAnthropicModel,
  featuresFromModelsDevEntry,
  featuresFromOllamaShow,
  lookupModelsDev,
  resolveModelMetadata,
} from '@/llm/services/model-detection'

describe('featuresFromOllamaShow', () => {
  it('maps capabilities and reads <arch>.context_length', () => {
    expect(
      featuresFromOllamaShow({
        capabilities: ['completion', 'vision', 'tools', 'thinking'],
        model_info: { 'qwen35.context_length': 262144, 'qwen35.block_count': 40 },
      })
    ).toEqual({
      features: ['text', 'vision', 'tool', 'thinking'],
      contextLength: 262144,
    })
  })

  it('maps embedding models', () => {
    expect(
      featuresFromOllamaShow({ capabilities: ['embedding'] }).features
    ).toEqual(['embeeding'])
  })

  it('leaves features undetected when an old Ollama omits capabilities', () => {
    expect(featuresFromOllamaShow({ model_info: {} })).toEqual({
      features: undefined,
      contextLength: undefined,
    })
  })
})

describe('featuresFromAnthropicModel', () => {
  it('reads max_input_tokens and capabilities', () => {
    expect(
      featuresFromAnthropicModel({
        id: 'claude-opus-4-8',
        max_input_tokens: 1000000,
        capabilities: {
          image_input: { supported: true },
          thinking: { supported: true },
          effort: { supported: true },
        },
      })
    ).toEqual({
      features: ['text', 'tool', 'vision', 'thinking_effort'],
      contextLength: 1000000,
    })
  })

  it('returns only context length when capabilities are missing', () => {
    expect(
      featuresFromAnthropicModel({ id: 'x', max_input_tokens: 200000 })
    ).toEqual({ contextLength: 200000 })
  })
})

describe('featuresFromModelsDevEntry', () => {
  it('maps tool_call, image input, effort reasoning and limit.context', () => {
    expect(
      featuresFromModelsDevEntry({
        tool_call: true,
        reasoning: true,
        reasoning_options: [{ type: 'toggle' }, { type: 'effort' }],
        modalities: { input: ['text', 'image'], output: ['text'] },
        limit: { context: 1048576, output: 65536 },
      })
    ).toEqual({
      features: ['text', 'tool', 'vision', 'thinking_effort'],
      contextLength: 1048576,
    })
  })

  it('uses a thinking toggle when reasoning has no effort option', () => {
    expect(
      featuresFromModelsDevEntry({
        reasoning: true,
        reasoning_options: [{ type: 'toggle' }],
        modalities: { input: ['text'], output: ['text'] },
      }).features
    ).toEqual(['text', 'thinking'])
  })

  it('maps embedding models', () => {
    expect(
      featuresFromModelsDevEntry({ type: 'embedding', limit: { context: 8192 } })
    ).toEqual({ features: ['embeeding'], contextLength: 8192 })
  })
})

const catalog = {
  openai: {
    'gpt-4o': {
      tool_call: true,
      modalities: { input: ['text', 'image'], output: ['text'] },
      limit: { context: 128000 },
    },
  },
  google: {
    'gemini-3-flash': {
      tool_call: true,
      modalities: { input: ['text'], output: ['text'] },
      limit: { context: 1048576 },
    },
  },
}

describe('lookupModelsDev', () => {
  it('maps our provider names to models.dev ids', () => {
    expect(lookupModelsDev(catalog, 'gemini', 'models/gemini-3-flash')).toEqual(
      { features: ['text', 'tool'], contextLength: 1048576 }
    )
  })

  it('searches every provider for custom OpenAI-compatible endpoints', () => {
    expect(
      lookupModelsDev(catalog, 'openai-compatible', 'gpt-4o')?.contextLength
    ).toBe(128000)
  })

  it('returns null for an unknown model', () => {
    expect(lookupModelsDev(catalog, 'openai', 'nope')).toBeNull()
  })
})

describe('resolveModelMetadata', () => {
  it('prefers what the provider reported', () => {
    expect(
      resolveModelMetadata({
        provider: 'openai',
        code: 'gpt-4o',
        detected: { features: ['text'], contextLength: 1000 },
        catalog,
        defaultContextLength: 64000,
      })
    ).toEqual({ features: ['text'], contextLength: 1000, source: 'provider' })
  })

  it('falls back to models.dev', () => {
    expect(
      resolveModelMetadata({
        provider: 'openai',
        code: 'gpt-4o',
        catalog,
        defaultContextLength: 64000,
      })
    ).toEqual({
      features: ['text', 'tool', 'vision'],
      contextLength: 128000,
      source: 'models.dev',
    })
  })

  it('guesses from the name when nothing else knows the model', () => {
    expect(
      resolveModelMetadata({
        provider: 'openai',
        code: 'gpt-unknown',
        catalog: null,
        defaultContextLength: 64000,
      })
    ).toEqual({
      features: ['text', 'tool'],
      contextLength: 64000,
      source: 'guess',
    })
  })

  it('keeps manual context length with models.dev features', () => {
    const result = resolveModelMetadata({
      provider: 'azure',
      code: 'gpt-4o',
      detected: { contextLength: 50000 },
      detectedSource: 'manual',
      catalog: { azure: catalog.openai },
      defaultContextLength: 64000,
    })
    expect(result.features).toEqual(['text', 'tool', 'vision'])
    expect(result.contextLength).toBe(50000)
  })
})
