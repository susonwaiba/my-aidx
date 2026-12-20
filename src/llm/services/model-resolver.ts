import { prisma } from '@/api/lib/prisma'
import type { ModelConfig, Prisma } from '@prisma/client'
import {
  applyModelConfig,
  loadModelConfigs,
  modelConfigKey,
  PROVIDER_MODEL_WHERE,
} from '@/llm/services/model-config'
import {
  settingsRecord,
  stringSetting,
  type ProviderCredentials,
} from '@/lib/model-settings'

export type {
  ManualModelDefinition,
  ProviderCredentials,
} from '@/lib/model-settings'
export {
  manualModels,
  settingsRecord,
  stringSetting,
} from '@/lib/model-settings'

export interface ResolvedModelRecord {
  id: string
  code: string
  label: string
  description: string | null
  provider: string | null
  features: string[]
  contextLength: number | null
  /** Admin-set context length only (see EffectiveModelSettings). */
  configuredContextLength: number | null
  isDefault: boolean
  credentials: ProviderCredentials
  settings: Record<string, unknown>
}

type ModelWithProviderConfig = Prisma.ModelGetPayload<{
  include: { providerConfig: true }
}>

function toResolvedModel(
  model: ModelWithProviderConfig,
  modelConfig: ModelConfig | null
): ResolvedModelRecord {
  const config = model.providerConfig
  const settings = settingsRecord(config?.settings)
  const effective = applyModelConfig(model, modelConfig)

  return {
    id: model.id,
    code: model.code,
    label: model.label,
    description: model.description,
    provider: model.provider ?? config?.provider ?? null,
    features: effective.features,
    contextLength: effective.contextLength,
    configuredContextLength: effective.configuredContextLength,
    isDefault: model.isDefault,
    settings,
    credentials: {
      apiKey: config?.apiKey ?? undefined,
      bearerToken: config?.bearerToken ?? undefined,
      baseUrl: config?.baseUrl ?? undefined,
      orgId: config?.orgId ?? undefined,
      apiVersion: stringSetting(settings, 'apiVersion'),
    },
  }
}

/**
 * Resolves a model id (or legacy code) to its DB row plus provider credentials,
 * with admin model config applied. Models disabled by an admin never resolve.
 */
export async function resolveModelRecord(
  model?: string
): Promise<ResolvedModelRecord | null> {
  const records = await prisma.model.findMany({
    where: {
      deletedAt: null,
      AND: [
        PROVIDER_MODEL_WHERE,
        ...(model ? [{ OR: [{ id: model }, { code: model }] }] : []),
      ],
    },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    include: { providerConfig: true },
  })
  const configs = await loadModelConfigs(records)

  for (const record of records) {
    const config =
      configs.get(modelConfigKey(record.provider, record.code)) ?? null
    if (applyModelConfig(record, config).enabled) {
      return toResolvedModel(record, config)
    }
  }
  return null
}
