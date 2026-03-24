import { LLM_CONFIGS, LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { ChatOllama } from '@langchain/ollama'

export interface GetOllamaModelProps {
  model?: string
  verbose?: boolean
  think?: boolean
  streaming?: false
  temperature?: number
  abortSignal?: AbortSignal
}

export function getOllamaModel(props: GetOllamaModelProps = {}) {
  const model = new ChatOllama({
    model: props?.model ? LLM_CONFIGS[props.model].code : LLM_DEFAULT_MODEL,
    verbose: props?.verbose,
    temperature: props.temperature,
    maxRetries: 2,
    think:
      props.think === false
        ? false
        : props.model && LLM_CONFIGS[props.model]?.features?.thinking
          ? true
          : undefined,
    ...(props.model && LLM_CONFIGS[props.model]?.hardOptions
      ? LLM_CONFIGS[props.model]?.hardOptions
      : {}),
    streaming: props.streaming,
  })
  return model
}
