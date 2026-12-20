import { mapModelFeatures } from '@/llm/services/model-features'

/**
 * Where a model's features / context length came from at sync, best first:
 * - provider: the provider's own API (Ollama /api/show, Anthropic /v1/models)
 * - manual: the admin's `models` array in provider settings
 * - models.dev: the public models.dev catalog
 * - guess: model-name keywords (mapModelFeatures) and a default context length
 */
export type ModelMetadataSource = 'provider' | 'manual' | 'models.dev' | 'guess'

export interface DetectedModelInfo {
  features?: string[]
  contextLength?: number
}

export interface ResolvedModelMetadata {
  features: string[]
  contextLength: number
  source: ModelMetadataSource
}

const MODELS_DEV_URL = 'https://models.dev/api.json'
const MODELS_DEV_TTL_MS = 6 * 60 * 60 * 1000
const MODELS_DEV_TIMEOUT_MS = 15_000

/** Our provider names -> models.dev provider ids. Unlisted providers search every provider. */
const MODELS_DEV_PROVIDER_IDS: Record<string, string> = {
  openai: 'openai',
  anthropic: 'anthropic',
  nvidia: 'nvidia',
  groq: 'groq',
  mistral: 'mistral',
  openrouter: 'openrouter',
  gemini: 'google',
  google: 'google',
  azure: 'azure',
  'azure-openai': 'azure',
  'ollama-remote': 'ollama-cloud',
}

function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string')
    : []
}

function positiveNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : undefined
}

function isSupported(value: unknown): boolean {
  return recordValue(value).supported === true
}

function withoutDuplicates(features: string[]): string[] {
  return [...new Set(features)]
}

// ---------------------------------------------------------------------------
// Ollama: POST /api/show
// ---------------------------------------------------------------------------

/** Ollama capability names -> our feature flags. */
const OLLAMA_CAPABILITY_FEATURES: Record<string, string> = {
  completion: 'text',
  tools: 'tool',
  vision: 'vision',
  thinking: 'thinking',
  embedding: 'embeeding',
}

export function featuresFromOllamaShow(show: unknown): DetectedModelInfo {
  const data = recordValue(show)
  const capabilities = stringArray(data.capabilities)
  const features = capabilities.flatMap((c) => {
    const feature = OLLAMA_CAPABILITY_FEATURES[c]
    return feature ? [feature] : []
  })

  // model_info holds the trained context as "<architecture>.context_length".
  const modelInfo = recordValue(data.model_info)
  const contextKey = Object.keys(modelInfo).find((k) =>
    k.endsWith('.context_length')
  )
  const contextLength = contextKey
    ? positiveNumber(modelInfo[contextKey])
    : undefined

  return {
    // Older Ollama versions return no capabilities: leave features undetected.
    features: features.length > 0 ? withoutDuplicates(features) : undefined,
    contextLength,
  }
}

export async function ollamaFetchModelInfo(
  baseUrl: string,
  model: string,
  bearerToken?: string
): Promise<DetectedModelInfo> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`
  }
  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/show`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model }),
    })
    if (!res.ok) {
      return {}
    }
    return featuresFromOllamaShow((await res.json()) as unknown)
  } catch (error) {
    console.warn(`Ollama /api/show failed for ${model}:`, error)
    return {}
  }
}

// ---------------------------------------------------------------------------
// Anthropic: GET /v1/models entries
// ---------------------------------------------------------------------------

/** Reads max_input_tokens and capabilities from one Anthropic /v1/models entry. */
export function featuresFromAnthropicModel(item: unknown): DetectedModelInfo {
  const data = recordValue(item)
  const contextLength = positiveNumber(data.max_input_tokens)
  const capabilities = data.capabilities
  if (!capabilities || typeof capabilities !== 'object') {
    return { contextLength }
  }
  const caps = recordValue(capabilities)
  // Every Claude chat model supports tool use; it is not a listed capability.
  const features = ['text', 'tool']
  if (isSupported(caps.image_input)) {
    features.push('vision')
  }
  if (isSupported(caps.effort)) {
    features.push('thinking_effort')
  } else if (isSupported(caps.thinking)) {
    features.push('thinking')
  }
  return { features, contextLength }
}

// ---------------------------------------------------------------------------
// models.dev catalog
// ---------------------------------------------------------------------------

export type ModelsDevCatalog = Record<string, Record<string, unknown>>

let modelsDevCache: { at: number; catalog: ModelsDevCatalog } | null = null
let modelsDevInFlight: Promise<ModelsDevCatalog | null> | null = null

async function loadModelsDevCatalog(): Promise<ModelsDevCatalog | null> {
  const res = await fetch(MODELS_DEV_URL, {
    signal: AbortSignal.timeout(MODELS_DEV_TIMEOUT_MS),
  })
  if (!res.ok) {
    throw new Error(`models.dev request failed: ${res.status}`)
  }
  const raw = recordValue((await res.json()) as unknown)
  const catalog: ModelsDevCatalog = {}
  for (const [providerId, provider] of Object.entries(raw)) {
    catalog[providerId] = recordValue(recordValue(provider).models)
  }
  return catalog
}

/** Cached for MODELS_DEV_TTL_MS; returns null (never throws) when unreachable. */
export async function fetchModelsDevCatalog(): Promise<ModelsDevCatalog | null> {
  if (modelsDevCache && Date.now() - modelsDevCache.at < MODELS_DEV_TTL_MS) {
    return modelsDevCache.catalog
  }
  modelsDevInFlight ??= loadModelsDevCatalog()
    .then((catalog) => {
      if (catalog) {
        modelsDevCache = { at: Date.now(), catalog }
      }
      return catalog
    })
    .catch((error: unknown) => {
      console.warn('models.dev catalog unavailable, falling back:', error)
      return modelsDevCache?.catalog ?? null
    })
    .finally(() => {
      modelsDevInFlight = null
    })
  return modelsDevInFlight
}

export function featuresFromModelsDevEntry(entry: unknown): DetectedModelInfo {
  const data = recordValue(entry)
  const contextLength = positiveNumber(recordValue(data.limit).context)
  const modalities = recordValue(data.modalities)
  const input = stringArray(modalities.input)
  const output = stringArray(modalities.output)

  if (data.type === 'embedding') {
    return { features: ['embeeding'], contextLength }
  }

  const features: string[] = []
  if (output.length === 0 || output.includes('text')) {
    features.push('text')
  }
  if (data.tool_call === true) {
    features.push('tool')
  }
  if (input.includes('image')) {
    features.push('vision')
  }
  if (data.reasoning === true) {
    const optionTypes = Array.isArray(data.reasoning_options)
      ? data.reasoning_options.map((o) => recordValue(o).type)
      : []
    // Matches the chat UI: an effort picker, otherwise a thinking on/off toggle.
    features.push(
      optionTypes.includes('effort') ? 'thinking_effort' : 'thinking'
    )
  }
  return { features, contextLength }
}

export function lookupModelsDev(
  catalog: ModelsDevCatalog,
  provider: string,
  code: string
): DetectedModelInfo | null {
  const providerId = MODELS_DEV_PROVIDER_IDS[provider]
  const candidates = [code, code.replace(/^models\//, '')]

  if (providerId) {
    const models = catalog[providerId] ?? {}
    for (const id of candidates) {
      if (models[id]) {
        return featuresFromModelsDevEntry(models[id])
      }
    }
    return null
  }

  // Custom / OpenAI-compatible providers: the same model id under any provider.
  for (const models of Object.values(catalog)) {
    for (const id of candidates) {
      if (models[id]) {
        return featuresFromModelsDevEntry(models[id])
      }
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Combine sources
// ---------------------------------------------------------------------------

export interface ResolveModelMetadataProps {
  provider: string
  code: string
  /** What the provider API reported (or the admin's manual entry). */
  detected?: DetectedModelInfo
  detectedSource?: 'provider' | 'manual'
  catalog: ModelsDevCatalog | null
  defaultContextLength: number
}

/**
 * Picks features and context length per field from the best source that has
 * them: provider/manual, then models.dev, then the name-keyword guess.
 */
export function resolveModelMetadata({
  provider,
  code,
  detected,
  detectedSource = 'provider',
  catalog,
  defaultContextLength,
}: ResolveModelMetadataProps): ResolvedModelMetadata {
  const fromCatalog = catalog ? lookupModelsDev(catalog, provider, code) : null

  let source: ModelMetadataSource = 'guess'
  let features: string[]
  if (detected?.features?.length) {
    features = detected.features
    source = detectedSource
  } else if (fromCatalog?.features?.length) {
    features = fromCatalog.features
    source = 'models.dev'
  } else {
    features = mapModelFeatures({ model: code })
  }

  const contextLength =
    detected?.contextLength ??
    fromCatalog?.contextLength ??
    defaultContextLength
  if (
    source === 'guess' &&
    (detected?.contextLength || fromCatalog?.contextLength)
  ) {
    source = detected?.contextLength ? detectedSource : 'models.dev'
  }

  return { features: withoutDuplicates(features), contextLength, source }
}
