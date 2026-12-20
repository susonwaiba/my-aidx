import { env } from '@/env'

const OLLAMA_BASE_URL = `${env.OLLAMA_BASE_URL ?? 'http://localhost:11434'}`

export type ModelDetails = {
  parent_model: string
  format: string
  family: string
  families: string[]
  parameter_size: string
  quantization_level: string
}

export type Model = {
  name: string
  model: string
  modified_at: string // ISO 8601 datetime format
  size: number // in bytes
  digest: string // e.g., SHA256 hash
  details: ModelDetails
}

export type ModelsResponse = {
  models: Model[]
}

export async function ollamaFetchTags(baseUrl?: string, bearerToken?: string): Promise<ModelsResponse> {
  const url = baseUrl || OLLAMA_BASE_URL
  const headers: HeadersInit = {}
  if (bearerToken) {
    headers['Authorization'] = `Bearer ${bearerToken}`
  }
  const res = await fetch(`${url}/api/tags`, { headers })
  if (!res.ok) {
    throw new Error(`Failed to fetch Ollama models: ${res.status} ${res.statusText}`)
  }
  return (await res.json()) as ModelsResponse
}

export async function ollamaFetchRunningModels() {
  const res = await fetch(`${OLLAMA_BASE_URL}/api/ps`)
  return (await res.json()) as ModelsResponse
}
