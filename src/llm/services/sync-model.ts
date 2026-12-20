import { prisma } from '@/api/lib/prisma'
import { PROVIDER_MODEL_WHERE } from '@/llm/services/model-config'
import { env } from '@/env'
import {
  featuresFromAnthropicModel,
  fetchModelsDevCatalog,
  ollamaFetchModelInfo,
  resolveModelMetadata,
  type DetectedModelInfo,
  type ResolvedModelMetadata,
} from '@/llm/services/model-detection'
import { ollamaFetchTags } from '@/llm/services/ollama'
import {
  manualModels,
  settingsRecord,
  type ManualModelDefinition,
  type ProviderCredentials,
} from '@/lib/model-settings'

export interface SyncModelProps {
  forced?: boolean
  apiKey?: string
  bearerToken?: string
  baseUrl?: string
  orgId?: string
  settings?: unknown
  providerConfigId?: string
  provider?: string
}

export interface SyncModelsForProviderProps {
  provider: string
  apiKey?: string
  bearerToken?: string
  baseUrl?: string
  orgId?: string
  settings?: unknown
  forced?: boolean
  providerConfigId?: string
}

type CatalogModel = Omit<ManualModelDefinition, 'contextLength'> & {
  /** What the provider API (or the admin's manual list) reported. */
  detected?: DetectedModelInfo
  detectedSource?: 'provider' | 'manual'
}

const DEFAULT_CONTEXT_LENGTH = 128000
const DEFAULT_OLLAMA_CONTEXT_LENGTH = 64000

/** Detected values first, then models.dev (fetched only when needed), then a guess. */
async function modelMetadata(
  provider: string,
  model: CatalogModel,
  defaultContextLength: number
): Promise<ResolvedModelMetadata> {
  const detected = model.detected
  const complete = Boolean(detected?.features?.length && detected.contextLength)
  return resolveModelMetadata({
    provider,
    code: model.code,
    detected,
    detectedSource: model.detectedSource,
    catalog: complete ? null : await fetchModelsDevCatalog(),
    defaultContextLength,
  })
}

function manualCatalog(settings: Record<string, unknown>): CatalogModel[] {
  return manualModels(settings).map(({ contextLength, ...model }) => ({
    ...model,
    detected: { contextLength },
    detectedSource: 'manual',
  }))
}

const OPENAI_COMPATIBLE_ENDPOINTS: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  mistral: 'https://api.mistral.ai/v1',
  nvidia: 'https://integrate.api.nvidia.com/v1',
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '')
}

function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function arrayValue(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function numberValue(value: unknown): number | undefined {
  const numeric =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value)
        : NaN
  return Number.isFinite(numeric) && numeric > 0 ? numeric : undefined
}

async function fetchJson(
  url: string,
  headers: Record<string, string> = {}
): Promise<unknown> {
  const response = await fetch(url, { headers })
  if (!response.ok) {
    throw new Error(
      `Model catalog request failed: ${response.status} ${response.statusText}`
    )
  }
  return (await response.json()) as unknown
}

function openAIList(value: unknown): CatalogModel[] {
  return arrayValue(recordValue(value).data).flatMap((raw) => {
    const item = recordValue(raw)
    const code = stringValue(item.id)
    if (!code) {
      return []
    }
    return [
      {
        code,
        label: stringValue(item.name) ?? code,
        description: stringValue(item.owned_by),
        detected: { contextLength: numberValue(item.context_length) },
      },
    ]
  })
}

async function fetchOpenAICompatibleCatalog(
  baseUrl: string,
  apiKey?: string
): Promise<CatalogModel[]> {
  const headers: Record<string, string> = {}
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`
  }
  return openAIList(
    await fetchJson(`${stripTrailingSlash(baseUrl)}/models`, headers)
  )
}

async function fetchAnthropicCatalog(
  credentials: ProviderCredentials
): Promise<CatalogModel[]> {
  const headers: Record<string, string> = {
    'anthropic-version': '2023-06-01',
  }
  if (credentials.apiKey) {
    headers['x-api-key'] = credentials.apiKey
  }
  const baseUrl = credentials.baseUrl ?? 'https://api.anthropic.com/v1'
  const data = await fetchJson(`${stripTrailingSlash(baseUrl)}/models`, headers)

  return arrayValue(recordValue(data).data).flatMap((raw) => {
    const item = recordValue(raw)
    const code = stringValue(item.id)
    if (!code) {
      return []
    }
    return [
      {
        code,
        label: stringValue(item.display_name) ?? code,
        detected: featuresFromAnthropicModel(item),
      },
    ]
  })
}

async function fetchGoogleCatalog(
  credentials: ProviderCredentials
): Promise<CatalogModel[]> {
  const baseUrl =
    credentials.baseUrl ?? 'https://generativelanguage.googleapis.com/v1beta'
  const key = credentials.apiKey
    ? `?key=${encodeURIComponent(credentials.apiKey)}`
    : ''
  const data = await fetchJson(`${stripTrailingSlash(baseUrl)}/models${key}`)

  return arrayValue(recordValue(data).models).flatMap((raw) => {
    const item = recordValue(raw)
    const fullName = stringValue(item.name)
    const code = fullName?.startsWith('models/') ? fullName.slice(7) : fullName
    if (!code) {
      return []
    }
    return [
      {
        code,
        label: stringValue(item.displayName) ?? code,
        description: stringValue(item.description),
        detected: { contextLength: numberValue(item.inputTokenLimit) },
      },
    ]
  })
}

async function fetchProviderCatalog({
  provider,
  credentials,
  settings,
}: {
  provider: string
  credentials: ProviderCredentials
  settings: Record<string, unknown>
}): Promise<CatalogModel[]> {
  const manual = manualCatalog(settings)
  if (manual.length > 0) {
    return manual
  }

  if (provider === 'anthropic') {
    return fetchAnthropicCatalog(credentials)
  }
  if (provider === 'gemini' || provider === 'google') {
    return fetchGoogleCatalog(credentials)
  }
  if (provider === 'azure' || provider === 'azure-openai') {
    throw new Error(
      'Azure OpenAI has no model listing API. Add a models array to the provider settings.'
    )
  }

  const endpoint = credentials.baseUrl ?? OPENAI_COMPATIBLE_ENDPOINTS[provider]
  if (!endpoint) {
    throw new Error(`Unknown provider: ${provider}`)
  }
  return fetchOpenAICompatibleCatalog(endpoint, credentials.apiKey)
}

/** Seeds from configured providers when present, otherwise from local Ollama. */
export async function syncModel(props: SyncModelProps = {}): Promise<void> {
  const providers = await prisma.providerConfig.findMany({
    where: { deletedAt: null, enabled: true },
  })

  if (providers.length > 0) {
    // Sequential by design: models share the (code, provider) unique key.
    for (const provider of providers) {
      await syncModelsForProvider({
        provider: provider.provider,
        apiKey: provider.apiKey ?? undefined,
        bearerToken: provider.bearerToken ?? undefined,
        baseUrl: provider.baseUrl ?? undefined,
        orgId: provider.orgId ?? undefined,
        settings: settingsRecord(provider.settings),
        providerConfigId: provider.id,
      })
    }
    return
  }

  await syncOllamaModel(props)
}

export async function syncModelsForProvider({
  provider,
  apiKey,
  bearerToken,
  baseUrl,
  orgId,
  settings,
  forced,
  providerConfigId,
}: SyncModelsForProviderProps): Promise<number> {
  const providerType = provider.toLowerCase()
  const providerSettings = settingsRecord(settings)

  if (providerType === 'ollama' || providerType === 'ollama-remote') {
    if (manualModels(providerSettings).length > 0) {
      await syncProviderModels({
        models: manualCatalog(providerSettings),
        provider: providerType,
        forced,
        providerConfigId,
      })
    } else {
      await syncOllamaModel({
        forced,
        baseUrl,
        bearerToken,
        provider: providerType,
        providerConfigId,
        settings: providerSettings,
      })
    }
  } else {
    const models = await fetchProviderCatalog({
      provider: providerType,
      credentials: { apiKey, bearerToken, baseUrl, orgId },
      settings: providerSettings,
    })
    await syncProviderModels({
      models,
      provider: providerType,
      forced,
      providerConfigId,
    })
  }

  return prisma.model.count({
    where: {
      ...PROVIDER_MODEL_WHERE,
      provider: providerType,
      deletedAt: null,
      ...(providerConfigId ? { providerConfigId } : {}),
    },
  })
}

async function syncProviderModels({
  models,
  provider,
  forced,
  providerConfigId,
}: {
  models: CatalogModel[]
  provider: string
  forced?: boolean
  providerConfigId?: string
}): Promise<void> {
  if (forced) {
    // Only this provider's models: harness models can share the provider name.
    await prisma.model.deleteMany({
      where: {
        ...PROVIDER_MODEL_WHERE,
        provider,
        ...(providerConfigId ? { providerConfigId } : {}),
      },
    })
  }

  for (const model of models) {
    const { features, contextLength, source } = await modelMetadata(
      provider,
      model,
      DEFAULT_CONTEXT_LENGTH
    )

    await prisma.model.upsert({
      where: {
        code_provider_harness: {
          code: model.code,
          provider,
          harness: 'none',
        },
      },
      update: {
        label: model.label ?? model.code,
        description: model.description ?? null,
        contextLength: BigInt(contextLength),
        features,
        metadataSource: source,
        providerConfigId,
        updatedAt: new Date(),
      },
      create: {
        code: model.code,
        provider,
        harness: 'none',
        label: model.label ?? model.code,
        description: model.description ?? null,
        contextLength: BigInt(contextLength),
        features,
        metadataSource: source,
        providerConfigId,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    })
  }
}

export async function syncOllamaModel({
  forced,
  baseUrl,
  bearerToken,
  providerConfigId,
  provider,
  settings,
}: SyncModelProps): Promise<void> {
  const manual = settings ? manualCatalog(settingsRecord(settings)) : []
  if (manual.length > 0) {
    const providerType = provider ?? (bearerToken ? 'ollama-remote' : 'ollama')
    await syncProviderModels({
      models: manual,
      provider: providerType,
      forced,
      providerConfigId,
    })
    return
  }

  const providerType = provider ?? (bearerToken ? 'ollama-remote' : 'ollama')
  const tags = await ollamaFetchTags(baseUrl, bearerToken)

  if (tags.models?.length && forced) {
    await prisma.model.deleteMany({
      where: {
        ...PROVIDER_MODEL_WHERE,
        provider: providerType,
        ...(providerConfigId ? { providerConfigId } : {}),
      },
    })
  }

  const ollamaBaseUrl = baseUrl ?? env.OLLAMA_BASE_URL
  for (const model of tags.models) {
    const detected = await ollamaFetchModelInfo(
      ollamaBaseUrl,
      model.model,
      bearerToken
    )
    const { features, contextLength, source } = await modelMetadata(
      providerType,
      { code: model.model, detected, detectedSource: 'provider' },
      DEFAULT_OLLAMA_CONTEXT_LENGTH
    )
    await prisma.model.upsert({
      where: {
        code_provider_harness: {
          code: model.model,
          provider: providerType,
          harness: 'none',
        },
      },
      update: {
        label: model.name,
        size: model.size,
        contextLength: BigInt(contextLength),
        features,
        metadataSource: source,
        modelModifiedAt: model.modified_at,
        family: model.details.family,
        families: model.details.families ?? [],
        quantizationLevel: model.details.quantization_level,
        parameterSize: model.details.parameter_size,
        providerConfigId,
        updatedAt: new Date(),
      },
      create: {
        code: model.model,
        provider: providerType,
        harness: 'none',
        label: model.name,
        size: model.size,
        contextLength: BigInt(contextLength),
        features,
        metadataSource: source,
        modelModifiedAt: model.modified_at,
        family: model.details.family,
        families: model.details.families ?? [],
        quantizationLevel: model.details.quantization_level,
        parameterSize: model.details.parameter_size,
        providerConfigId,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    })
  }
}
