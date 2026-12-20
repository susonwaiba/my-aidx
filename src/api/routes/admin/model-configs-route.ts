import { prisma } from '@/api/lib/prisma'
import { getCurrentUser } from '@/api/lib/auth'
import { z } from 'zod'
import {
  CONFIGURABLE_MODEL_FEATURES,
  isProviderModel,
} from '@/llm/services/model-config'

const modelConfigSchema = z.object({
  modelId: z.string().min(1),
  enabled: z.boolean(),
  overrideFeatures: z.boolean(),
  features: z.array(z.enum(CONFIGURABLE_MODEL_FEATURES)),
  contextLength: z.number().int().positive().max(100_000_000).nullable(),
})

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function requireAdmin(req: Request): Promise<Response | null> {
  const currentUser = await getCurrentUser(req)
  return currentUser.roles?.includes('ADMIN')
    ? null
    : json({ error: 'Unauthorized' }, 403)
}

async function findProviderModel(modelId: string) {
  const model = await prisma.model.findUnique({
    where: { id: modelId, deletedAt: null },
  })
  if (!model || !model.provider || !isProviderModel(model)) {
    return null
  }
  return { ...model, provider: model.provider }
}

/**
 * Per-model admin config for provider-synced models (not harness models).
 * PUT creates or replaces it; DELETE resets the model to its synced values.
 */
export const modelConfigsRoute = {
  async PUT(req: Request) {
    try {
      const denied = await requireAdmin(req)
      if (denied) {
        return denied
      }

      const parsed = modelConfigSchema.safeParse(await req.json())
      if (!parsed.success) {
        return json(
          { error: parsed.error.issues[0]?.message ?? 'Invalid body' },
          400
        )
      }
      const { modelId, ...data } = parsed.data

      const model = await findProviderModel(modelId)
      if (!model) {
        return json({ error: 'Model not found' }, 404)
      }

      const values = {
        enabled: data.enabled,
        overrideFeatures: data.overrideFeatures,
        features: data.features,
        contextLength:
          data.contextLength === null ? null : BigInt(data.contextLength),
      }
      await prisma.modelConfig.upsert({
        where: {
          provider_code: { provider: model.provider, code: model.code },
        },
        update: values,
        create: { provider: model.provider, code: model.code, ...values },
      })

      return json({ ok: true }, 200)
    } catch (error) {
      console.error('Error saving model config:', error)
      return json({ error: 'Internal server error' }, 500)
    }
  },

  async DELETE(req: Request) {
    try {
      const denied = await requireAdmin(req)
      if (denied) {
        return denied
      }

      const modelId = new URL(req.url).searchParams.get('modelId')
      if (!modelId) {
        return json({ error: 'modelId is required' }, 400)
      }
      const model = await findProviderModel(modelId)
      if (!model) {
        return json({ error: 'Model not found' }, 404)
      }

      await prisma.modelConfig.deleteMany({
        where: { provider: model.provider, code: model.code },
      })
      return json({ ok: true }, 200)
    } catch (error) {
      console.error('Error resetting model config:', error)
      return json({ error: 'Internal server error' }, 500)
    }
  },
}
