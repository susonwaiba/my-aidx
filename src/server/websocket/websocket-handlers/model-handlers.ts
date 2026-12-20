import { prisma } from '@/api/lib/prisma'
import {
  applyModelConfig,
  isProviderModel,
  loadModelConfigs,
  modelConfigKey,
} from '@/llm/services/model-config'
import { WEBSOCKET_EVENTS } from '../websocket-events'
import type { WebSocketHandlerDeps } from '../websocket-handler-deps'

export async function handleFetchConfig(deps: WebSocketHandlerDeps): Promise<void> {
  const models = await prisma.model.findMany({
    where: {
      deletedAt: null,
    },
    orderBy: [
      { isDefault: 'desc' },
      { provider: 'asc' },
      { label: 'asc' },
    ],
  })
  const configs = await loadModelConfigs(models)
  const enabledModels = models.flatMap((m) => {
    const effective = applyModelConfig(
      m,
      configs.get(modelConfigKey(m.provider, m.code))
    )
    return effective.enabled ? [{ model: m, effective }] : []
  })

  // The default chat model must be a provider model, never a harness model.
  const providerModels = enabledModels.filter(({ model: m }) =>
    isProviderModel(m)
  )

  deps.send({
    type: WEBSOCKET_EVENTS.CONFIG_UPDATE,
    payload: {
      availableModels: enabledModels.map(({ model: m, effective }) => ({
        id: m.id,
        code: m.code,
        label: m.label,
        description: m.description,
        provider: m.provider,
        features: effective.features,
        contextLength: effective.contextLength,
        isDefault: m.isDefault,
        harness: m.harness,
        providerConfigId: m.providerConfigId,
      })),
      defaultModel:
        providerModels.find(({ model: m }) => m.isDefault)?.model.id ??
        providerModels[0]?.model.id,
    },
  })
}
