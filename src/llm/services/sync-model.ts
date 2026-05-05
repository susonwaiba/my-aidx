import { prisma } from '@/api/lib/prisma'
import { mapModelFeatures } from '@/llm/services/model-features'
import { ollamaFetchTags } from '@/llm/services/ollama'

export interface SyncModelProps {
  forced?: boolean
}

const OPENAI_MODELS = [
  { code: 'gpt-5.2', label: 'GPT-5.2', contextLength: 200000 },
  { code: 'gpt-5', label: 'GPT-5', contextLength: 200000 },
  { code: 'gpt-5-mini', label: 'GPT-5 Mini', contextLength: 200000 },
  { code: 'gpt-5-nano', label: 'GPT-5 Nano', contextLength: 200000 },
  { code: 'gpt-4.1', label: 'GPT-4.1', contextLength: 1000000 },
  { code: 'gpt-4.1-mini', label: 'GPT-4.1 Mini', contextLength: 1000000 },
  { code: 'gpt-4.1-nano', label: 'GPT-4.1 Nano', contextLength: 1000000 },
  { code: 'gpt-4o', label: 'GPT-4o', contextLength: 128000 },
  { code: 'gpt-4o-mini', label: 'GPT-4o Mini', contextLength: 128000 },
  { code: 'o3', label: 'o3', contextLength: 200000 },
  { code: 'o3-mini', label: 'o3 Mini', contextLength: 200000 },
  { code: 'o4-mini', label: 'o4 Mini', contextLength: 200000 },
]

const ANTHROPIC_MODELS = [
  { code: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6', contextLength: 200000 },
  { code: 'claude-sonnet-4-5-20250929', label: 'Claude Sonnet 4.5', contextLength: 200000 },
  { code: 'claude-opus-4-20250514', label: 'Claude Opus 4', contextLength: 200000 },
  { code: 'claude-opus-4-1-20250805', label: 'Claude Opus 4.1', contextLength: 200000 },
  { code: 'claude-haiku-4-20250307', label: 'Claude Haiku 4', contextLength: 200000 },
  { code: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4', contextLength: 200000 },
  { code: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet', contextLength: 200000 },
  { code: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku', contextLength: 200000 },
]

const GEMINI_MODELS = [
  { code: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', contextLength: 1000000 },
  { code: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', contextLength: 1000000 },
  { code: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', contextLength: 1000000 },
  { code: 'gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash Lite', contextLength: 1000000 },
]

const MISTRAL_MODELS = [
  { code: 'mistral-large-2411', label: 'Mistral Large 24.11', contextLength: 128000 },
  { code: 'mistral-small-2503', label: 'Mistral Small 25.03', contextLength: 128000 },
  { code: 'codestral-2501', label: 'Codestral 25.01', contextLength: 256000 },
  { code: 'ministral-8b-2410', label: 'Ministral 8B', contextLength: 128000 },
  { code: 'ministral-3b-2410', label: 'Ministral 3B', contextLength: 128000 },
  { code: 'mistral-saba-2502', label: 'Mistral Saba', contextLength: 32000 },
  { code: 'pixtral-large-2411', label: 'Pixtral Large', contextLength: 128000 },
  { code: 'pixtral-12b-2409', label: 'Pixtral 12B', contextLength: 128000 },
]

const GROQ_MODELS = [
  { code: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B', contextLength: 128000 },
  { code: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B', contextLength: 128000 },
  { code: 'llama-3.2-90b-vision-preview', label: 'Llama 3.2 90B Vision', contextLength: 128000 },
  { code: 'llama-3.2-11b-vision-preview', label: 'Llama 3.2 11B Vision', contextLength: 128000 },
  { code: 'mixtral-8x7b-32768', label: 'Mixtral 8x7B', contextLength: 32768 },
  { code: 'gemma2-9b-it', label: 'Gemma 2 9B', contextLength: 8192 },
  { code: 'deepseek-r1-distill-llama-70b', label: 'DeepSeek R1 Distill 70B', contextLength: 128000 },
  { code: 'qwen-2.5-32b', label: 'Qwen 2.5 32B', contextLength: 128000 },
  { code: 'qwen-qwq-32b', label: 'Qwen QwQ 32B', contextLength: 128000 },
]

export async function syncModel(props: SyncModelProps = {}) {
  await syncOllamaModel(props)
  await syncOpenAIModel(props)
  await syncAnthropicModel(props)
  await syncGeminiModel(props)
  await syncMistralModel(props)
  await syncGroqModel(props)
}

async function syncProviderModels({
  models,
  provider,
  forced,
}: {
  models: { code: string; label: string; contextLength: number }[]
  provider: string
  forced?: boolean
}) {
  if (forced) {
    await prisma.model.deleteMany({
      where: { provider },
    })
  }

  for (const model of models) {
    await prisma.model.upsert({
      where: {
        code_provider: {
          code: model.code,
          provider,
        },
      },
      update: {
        label: model.label,
        contextLength: BigInt(model.contextLength),
        features: mapModelFeatures({ model: model.code }),
        updatedAt: new Date(),
      },
      create: {
        code: model.code,
        provider,
        label: model.label,
        contextLength: BigInt(model.contextLength),
        features: mapModelFeatures({ model: model.code }),
        updatedAt: new Date(),
        createdAt: new Date(),
      },
    })
  }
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

export async function syncOpenAIModel({ forced }: SyncModelProps) {
  await syncProviderModels({
    models: OPENAI_MODELS,
    provider: 'openai',
    forced,
  })
}

export async function syncAnthropicModel({ forced }: SyncModelProps) {
  await syncProviderModels({
    models: ANTHROPIC_MODELS,
    provider: 'anthropic',
    forced,
  })
}

export async function syncGeminiModel({ forced }: SyncModelProps) {
  await syncProviderModels({
    models: GEMINI_MODELS,
    provider: 'gemini',
    forced,
  })
}

export async function syncMistralModel({ forced }: SyncModelProps) {
  await syncProviderModels({
    models: MISTRAL_MODELS,
    provider: 'mistral',
    forced,
  })
}

export async function syncGroqModel({ forced }: SyncModelProps) {
  await syncProviderModels({
    models: GROQ_MODELS,
    provider: 'groq',
    forced,
  })
}

