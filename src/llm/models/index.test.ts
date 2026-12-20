import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./openai', () => ({ getOpenAIModel: vi.fn(() => ({ kind: 'openai' })) }))
vi.mock('./anthropic', () => ({
  getAnthropicModel: vi.fn(() => ({ kind: 'anthropic' })),
}))
vi.mock('./nvidia', () => ({ getNvidiaModel: vi.fn(() => ({ kind: 'nvidia' })) }))
vi.mock('./ollama', () => ({ getOllamaModel: vi.fn(() => ({ kind: 'ollama' })) }))
vi.mock('./azure-openai', () => ({
  getAzureOpenAIModel: vi.fn(() => ({ kind: 'azure' })),
}))

import { getAnthropicModel } from './anthropic'
import { getAzureOpenAIModel } from './azure-openai'
import { getNvidiaModel } from './nvidia'
import { getOllamaModel } from './ollama'
import { getOpenAIModel } from './openai'
import { resolveModel } from './index'

const CUSTOM_CODE = 'a-model-that-is-not-in-llm-configs'

describe('resolveModel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('routes by the provider stored on the model, not by a fixed config', () => {
    expect(resolveModel({ model: CUSTOM_CODE, provider: 'anthropic' })).toEqual({
      kind: 'anthropic',
    })
    expect(getAnthropicModel).toHaveBeenCalledWith(
      expect.objectContaining({ model: CUSTOM_CODE })
    )
  })

  it('routes known SDK providers', () => {
    resolveModel({ model: CUSTOM_CODE, provider: 'nvidia' })
    resolveModel({ model: CUSTOM_CODE, provider: 'azure' })
    expect(getNvidiaModel).toHaveBeenCalled()
    expect(getAzureOpenAIModel).toHaveBeenCalled()
  })

  it('uses OpenAI-compatible endpoints for gemini and openrouter', () => {
    resolveModel({ model: CUSTOM_CODE, provider: 'gemini' })
    resolveModel({ model: CUSTOM_CODE, provider: 'openrouter' })

    expect(getOpenAIModel).toHaveBeenCalledTimes(2)
    expect(getOpenAIModel).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        credentials: expect.objectContaining({
          baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        }),
      })
    )
    expect(getOpenAIModel).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        credentials: expect.objectContaining({
          baseUrl: 'https://openrouter.ai/api/v1',
        }),
      })
    )
  })

  it('keeps providerless models on local Ollama and honors custom endpoints', () => {
    resolveModel({ model: CUSTOM_CODE })
    expect(getOllamaModel).toHaveBeenCalledWith(
      expect.objectContaining({ model: CUSTOM_CODE })
    )

    resolveModel({
      model: CUSTOM_CODE,
      provider: 'my-custom-provider',
      credentials: { baseUrl: 'https://llm.example.com/v1', apiKey: 'key' },
    })
    expect(getOpenAIModel).toHaveBeenLastCalledWith(
      expect.objectContaining({
        credentials: expect.objectContaining({
          baseUrl: 'https://llm.example.com/v1',
          apiKey: 'key',
        }),
      })
    )
  })
})
