import { prisma } from '@/api/lib/prisma'
import type { ModelConfig, Prisma } from '@prisma/client'

export {
  CONFIGURABLE_MODEL_FEATURES,
  isConfigurableModelFeature,
  type ConfigurableModelFeature,
} from '@/lib/model-features'

interface ModelLike {
  code: string
  provider: string | null
  harness: string | null
  features: string[]
  contextLength: bigint | null
}

export interface EffectiveModelSettings {
  enabled: boolean
  features: string[]
  contextLength: number | null
  /** Context length an admin set explicitly; null means use the synced value. */
  configuredContextLength: number | null
  /** Admin config row, if one exists. */
  config: ModelConfig | null
}

export function modelConfigKey(provider: string | null, code: string): string {
  return `${provider ?? ''}\u0000${code}`
}

/**
 * Prisma filter for LLM provider models. Harness models share the Model table (and often
 * the same provider and code, e.g. OpenCode's `ollama/qwen3.5:9b`), so any query meant
 * for provider models must include this.
 */
export const PROVIDER_MODEL_WHERE = {
  OR: [{ harness: 'none' }, { harness: null }],
} satisfies Prisma.ModelWhereInput

/** Harness models are configured by their CLI, not here. */
export function isProviderModel(model: Pick<ModelLike, 'harness'>): boolean {
  return !model.harness || model.harness === 'none'
}

export function applyModelConfig(
  model: ModelLike,
  config: ModelConfig | null | undefined
): EffectiveModelSettings {
  const syncedContextLength = model.contextLength
    ? Number(model.contextLength)
    : null
  if (!config || !isProviderModel(model)) {
    return {
      enabled: true,
      features: model.features,
      contextLength: syncedContextLength,
      configuredContextLength: null,
      config: null,
    }
  }
  const configuredContextLength = config.contextLength
    ? Number(config.contextLength)
    : null
  return {
    enabled: config.enabled,
    features: config.overrideFeatures ? config.features : model.features,
    contextLength: configuredContextLength ?? syncedContextLength,
    configuredContextLength,
    config,
  }
}

/** Loads configs for the given models, keyed by modelConfigKey(provider, code). */
export async function loadModelConfigs(
  models: Array<Pick<ModelLike, 'provider' | 'code'>>
): Promise<Map<string, ModelConfig>> {
  const pairs = models.flatMap((m) =>
    m.provider ? [{ provider: m.provider, code: m.code }] : []
  )
  if (pairs.length === 0) {
    return new Map()
  }
  const configs = await prisma.modelConfig.findMany({ where: { OR: pairs } })
  return new Map(configs.map((c) => [modelConfigKey(c.provider, c.code), c]))
}

export async function loadModelConfig(
  model: Pick<ModelLike, 'provider' | 'code'>
): Promise<ModelConfig | null> {
  if (!model.provider) {
    return null
  }
  return prisma.modelConfig.findUnique({
    where: { provider_code: { provider: model.provider, code: model.code } },
  })
}
