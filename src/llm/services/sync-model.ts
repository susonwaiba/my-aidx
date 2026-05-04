import { prisma } from '@/api/lib/prisma'
import { mapModelFeatures } from '@/llm/services/model-features'
import { ollamaFetchTags } from '@/llm/services/ollama'

export interface SyncModelProps {
  forced?: boolean
}

export async function syncModel(props: SyncModelProps = {}) {
  await syncOllamaModel(props)
}

export async function syncOllamaModel({ forced }: SyncModelProps) {
  const tags = await ollamaFetchTags()

  if (tags.models?.length && forced) {
    await prisma.model.deleteMany({
      where: {
        provider: 'ollama',
      },
    })
  }

  for (const model of tags.models) {
    await prisma.model.upsert({
      where: {
        code_provider: {
          code: model.model,
          provider: 'ollama',
        },
      },
      update: {
        label: model.name,
        size: model.size,
        contextLength: 64000,
        features: mapModelFeatures({
          model: model.model,
        }),
        modelModifiedAt: model.modified_at,
        family: model.details.family,
        families: model.details.families ?? [],
        quantizationLevel: model.details.quantization_level,
        parameterSize: model.details.parameter_size,
        updatedAt: new Date(),
      },
      create: {
        code: model.model,
        provider: 'ollama',
        label: model.name,
        size: model.size,
        contextLength: 64000,
        features: mapModelFeatures({
          model: model.model,
        }),
        modelModifiedAt: model.modified_at,
        family: model.details.family,
        families: model.details.families ?? [],
        quantizationLevel: model.details.quantization_level,
        parameterSize: model.details.parameter_size,
        updatedAt: new Date(),
        createdAt: new Date(),
      },
    })
  }
  console.log('tags ->', JSON.stringify(tags))
}
