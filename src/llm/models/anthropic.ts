import { env } from '@/env'
import { LLM_CONFIGS, LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { ChatAnthropic } from '@langchain/anthropic'

export interface GetAnthropicModelProps {
  model?: string
  verbose?: boolean
  think?: boolean
  streaming?: false
  temperature?: number
  abortSignal?: AbortSignal
}

export function getAnthropicModel(props: GetAnthropicModelProps = {}) {
  const model = new ChatAnthropic({
    model: props?.model ? LLM_CONFIGS[props.model].code : LLM_DEFAULT_MODEL,
    verbose: props?.verbose,
    maxTokens: 32000,
    clientOptions:
      env.ANTHROPIC_API_KEY && env.ANTHROPIC_API_KEY !== ''
        ? {
            defaultHeaders: {
              'X-Api-Key': env.ANTHROPIC_API_KEY,
            },
          }
        : undefined,
    // think:
    //   props.model && LLM_CONFIGS[props.model]?.features?.thinking
    //     ? true
    //     : undefined,
  })
  return model
}
