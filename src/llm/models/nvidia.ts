import { env } from '@/env'
import { LLM_CONFIGS, LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { ChatOpenAI } from '@langchain/openai'

export interface GetNvidiaModelProps {
  model?: string
  verbose?: boolean
  think?: boolean
  streaming?: false
  temperature?: number
  abortSignal?: AbortSignal
}

export function getNvidiaModel(props: GetNvidiaModelProps = {}) {
  const model = new ChatOpenAI({
    model: props?.model ? LLM_CONFIGS[props.model].code : LLM_DEFAULT_MODEL,
    verbose: props?.verbose,
    apiKey: env.NVIDIA_API_KEY,
    configuration: {
      baseURL: 'https://integrate.api.nvidia.com/v1/',
      logLevel: 'debug',
    },
    temperature: props.temperature,
    modelKwargs:
      props.think === false
        ? undefined
        : props.model && LLM_CONFIGS[props.model]?.features?.thinking
          ? {
              // enable_thinking: true,
              // thinking: true,
              chat_template_kwargs: {
                enable_thinking: true,
                clear_thinking: false,
                //   thinking: true,
              },
            }
          : undefined,
    // ...{
    //   chat_template_kwargs: {
    //     enable_thinking: true,
    //   },
    // },
    maxRetries: 2,
    // think:
    //   props.think === false
    //     ? false
    //     : props.model && LLM_CONFIGS[props.model]?.features?.thinking
    //       ? true
    //       : undefined,
    ...(props.model && LLM_CONFIGS[props.model]?.hardOptions
      ? LLM_CONFIGS[props.model]?.hardOptions
      : {}),
    streaming: props.streaming,
  })
  return model
}
