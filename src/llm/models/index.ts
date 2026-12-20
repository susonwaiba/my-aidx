import type { ProviderCredentials } from '@/llm/services/model-resolver'
import { getAnthropicModel } from '@/llm/models/anthropic'
import { getAzureOpenAIModel } from '@/llm/models/azure-openai'
import { getNvidiaModel } from '@/llm/models/nvidia'
import { getOllamaModel } from '@/llm/models/ollama'
import { getOpenAIModel } from '@/llm/models/openai'
import { BaseChatModel } from '@langchain/core/language_models/chat_models'

export interface ResolveModelProps {
  model: string
  provider?: string | null
  credentials?: ProviderCredentials
  features?: string[]
  /**
   * Admin-set context window, sent to Ollama as num_ctx. Never pass the synced
   * value: that is the model's trained maximum and can exhaust memory.
   */
  contextLength?: number | null
  verbose?: boolean
  think?: boolean
  streaming?: false
  temperature?: number
  abortSignal?: AbortSignal
}

/** OpenAI-compatible endpoints used by providers that expose one. */
const OPENAI_COMPATIBLE_BASE_URLS: Record<string, string> = {
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  mistral: 'https://api.mistral.ai/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
  google: 'https://generativelanguage.googleapis.com/v1beta/openai',
}

export function resolveModel(props: ResolveModelProps): BaseChatModel {
  const provider = (props.provider ?? '').toLowerCase()

  switch (provider) {
    case 'anthropic':
      return getAnthropicModel(props)

    case 'nvidia':
      return getNvidiaModel(props)

    case 'azure':
    case 'azure-openai':
      return getAzureOpenAIModel(props)

    case 'ollama':
    case 'ollama-remote':
      return getOllamaModel(props)

    case 'openai':
      return getOpenAIModel(props)

    case 'openrouter':
    case 'groq':
    case 'mistral':
    case 'gemini':
    case 'google':
    case 'openai-compatible':
    default: {
      // Unknown/custom providers are treated as OpenAI-compatible when a
      // baseUrl is configured; models with no provider stay on local Ollama.
      if (!provider || provider.startsWith('ollama')) {
        return getOllamaModel(props)
      }
      const defaultBaseUrl = OPENAI_COMPATIBLE_BASE_URLS[provider]
      const credentials: ProviderCredentials = {
        ...props.credentials,
        baseUrl: props.credentials?.baseUrl ?? defaultBaseUrl,
      }
      return getOpenAIModel({ ...props, credentials })
    }
  }
}
