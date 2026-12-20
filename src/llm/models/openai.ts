import { env } from '@/env'
import type { ProviderCredentials } from '@/llm/services/model-resolver'
import { ChatOpenAI } from '@langchain/openai'

export interface GetOpenAIModelProps {
  model: string
  verbose?: boolean
  think?: boolean
  streaming?: false
  temperature?: number
  abortSignal?: AbortSignal
  credentials?: ProviderCredentials
}

export function getOpenAIModel(props: GetOpenAIModelProps) {
  const baseUrl =
    props.credentials?.baseUrl ?? env.OPENAI_BASE_URL ?? undefined

  return new ChatOpenAI({
    model: props.model,
    apiKey: props.credentials?.apiKey ?? env.OPENAI_API_KEY,
    verbose: props.verbose,
    temperature: props.temperature,
    maxRetries: 2,
    streaming: props.streaming,
    configuration: {
      ...(baseUrl ? { baseURL: baseUrl } : {}),
      ...(props.credentials?.orgId ? { organization: props.credentials.orgId } : {}),
    },
  })
}
