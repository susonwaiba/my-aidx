import { LLM_CONFIGS, LLMProvider } from '@/lib/llmConfig'
import { getAnthropicModel } from '@/llm/models/anthropic'
import { getNvidiaModel } from '@/llm/models/nvidia'
import { getOllamaModel } from '@/llm/models/ollama'
import { getOpenAIModel } from '@/llm/models/openai'
import { BaseChatModel } from '@langchain/core/language_models/chat_models'

export interface ResolveModelProps {
  model?: string
  verbose?: boolean
  think?: boolean
  streaming?: false
  temperature?: number
  abortSignal?: AbortSignal
}
export function resolveModel(props: ResolveModelProps): BaseChatModel {
  if (props.model && LLM_CONFIGS[props.model]) {
    if (LLM_CONFIGS[props.model].provider === LLMProvider.NVIDIA) {
      return getNvidiaModel(props)
    }
    if (LLM_CONFIGS[props.model].provider === LLMProvider.ANTHROPIC) {
      return getAnthropicModel(props)
    } else if (LLM_CONFIGS[props.model].provider === LLMProvider.OPENAI) {
      return getOpenAIModel(props)
    }
  }
  return getOllamaModel(props)
}
