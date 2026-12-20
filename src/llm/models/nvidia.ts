import { env } from '@/env'
import type { ProviderCredentials } from '@/llm/services/model-resolver'
import { ChatOpenAI } from '@langchain/openai'

export interface GetNvidiaModelProps {
  model: string
  verbose?: boolean
  think?: boolean
  streaming?: false
  temperature?: number
  abortSignal?: AbortSignal
  credentials?: ProviderCredentials
  features?: string[]
}

const NVIDIA_BASE_URL = 'https://integrate.api.nvidia.com/v1/'

export function getNvidiaModel(props: GetNvidiaModelProps) {
  const canThink = props.features?.includes('thinking') ?? false

  return new ChatOpenAI({
    model: props.model,
    verbose: props.verbose,
    apiKey: props.credentials?.apiKey ?? env.NVIDIA_API_KEY,
    configuration: {
      baseURL: props.credentials?.baseUrl ?? NVIDIA_BASE_URL,
    },
    temperature: props.temperature,
    modelKwargs:
      props.think === false || !canThink
        ? undefined
        : {
            chat_template_kwargs: {
              enable_thinking: true,
              clear_thinking: false,
            },
          },
    maxRetries: 2,
    streaming: props.streaming,
  })
}
