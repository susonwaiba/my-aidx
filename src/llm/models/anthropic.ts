import { env } from '@/env'
import type { ProviderCredentials } from '@/llm/services/model-resolver'
import { ChatAnthropic } from '@langchain/anthropic'

export interface GetAnthropicModelProps {
  model: string
  verbose?: boolean
  think?: boolean
  streaming?: false
  temperature?: number
  abortSignal?: AbortSignal
  credentials?: ProviderCredentials
}

export function getAnthropicModel(props: GetAnthropicModelProps) {
  const apiKey = props.credentials?.apiKey ?? env.ANTHROPIC_API_KEY

  return new ChatAnthropic({
    model: props.model,
    verbose: props.verbose,
    maxTokens: 32000,
    clientOptions: {
      ...(apiKey ? { defaultHeaders: { 'X-Api-Key': apiKey } } : {}),
      ...(props.credentials?.baseUrl ? { baseURL: props.credentials.baseUrl } : {}),
    },
  })
}
