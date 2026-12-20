import { env } from '@/env'
import type { ProviderCredentials } from '@/llm/services/model-resolver'
import { ChatOllama } from '@langchain/ollama'

export interface GetOllamaModelProps {
  model: string
  verbose?: boolean
  think?: boolean
  streaming?: false
  temperature?: number
  abortSignal?: AbortSignal
  credentials?: ProviderCredentials
  features?: string[]
  contextLength?: number | null
}

export function getOllamaModel(props: GetOllamaModelProps) {
  const headers: Record<string, string> = {}
  const bearerToken =
    props.credentials?.bearerToken ??
    env.OLLAMA_REMOTE_API_KEY ??
    env.OLLAMA_API_KEY
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`
  }

  const canThink = props.features?.includes('thinking') ?? false

  return new ChatOllama({
    model: props.model,
    baseUrl: props.credentials?.baseUrl ?? env.OLLAMA_BASE_URL,
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    temperature: props.temperature,
    maxRetries: 2,
    think: props.think === false ? false : canThink ? true : undefined,
    streaming: props.streaming,
    ...(props.contextLength ? { numCtx: props.contextLength } : {}),
  })
}
