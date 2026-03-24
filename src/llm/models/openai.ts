import { LLM_CONFIGS, LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { ChatOpenAI } from '@langchain/openai'

export interface GetOpenAIModelProps {
  model?: string
  verbose?: boolean
  think?: boolean
  streaming?: false
  temperature?: number
  abortSignal?: AbortSignal
}

export function getOpenAIModel(props: GetOpenAIModelProps = {}) {
  const model = new ChatOpenAI({
    model: props?.model ? LLM_CONFIGS[props.model].code : LLM_DEFAULT_MODEL,
    verbose: props?.verbose,
  })
  return model
}
