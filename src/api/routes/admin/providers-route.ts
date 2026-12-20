import { prisma } from '@/api/lib/prisma'
import { getCurrentUser } from '@/api/lib/auth'
import { z } from 'zod'
import type { Model, ModelConfig, Prisma } from '@prisma/client'
import {
  loadModelConfigs,
  modelConfigKey,
} from '@/llm/services/model-config'

function serializeModel(m: Model, config: ModelConfig | undefined) {
  return {
    ...m,
    contextLength: m.contextLength ? Number(m.contextLength) : null,
    size: m.size ? Number(m.size) : null,
    config: config
      ? {
          enabled: config.enabled,
          overrideFeatures: config.overrideFeatures,
          features: config.features,
          contextLength: config.contextLength
            ? Number(config.contextLength)
            : null,
        }
      : null,
  }
}

const providerConfigSchema = z.object({
  name: z.string().min(1),
  label: z.string().min(1),
  description: z.string().optional(),
  enabled: z.boolean().default(false),
  provider: z.string().min(1),
  apiKey: z.string().optional(),
  bearerToken: z.string().optional(),
  baseUrl: z.string().optional(),
  orgId: z.string().optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
})

export const providersRoute = {
  async GET(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)

      // Check admin role
      if (!currentUser.roles?.includes('ADMIN')) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const { searchParams } = new URL(req.url)
      const providerId = searchParams.get('id')

      if (providerId) {
        const provider = await prisma.providerConfig.findUnique({
          where: { id: providerId, deletedAt: null },
          include: { models: { where: { deletedAt: null }, orderBy: { label: 'asc' } } },
        })
        if (!provider) {
          return new Response(JSON.stringify({ error: 'Provider not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        const configs = await loadModelConfigs(provider.models)
        const serialized = {
          ...provider,
          models: provider.models.map((m) =>
            serializeModel(m, configs.get(modelConfigKey(m.provider, m.code)))
          ),
        }
        return new Response(JSON.stringify(serialized), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const providers = await prisma.providerConfig.findMany({
        where: { deletedAt: null },
        orderBy: { label: 'asc' },
        include: { models: { where: { deletedAt: null }, orderBy: { label: 'asc' } } },
      })

      const configs = await loadModelConfigs(
        providers.flatMap((p) => p.models)
      )
      const serialized = providers.map((p) => ({
        ...p,
        models: p.models.map((m) =>
          serializeModel(m, configs.get(modelConfigKey(m.provider, m.code)))
        ),
      }))

      return new Response(JSON.stringify(serialized), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error fetching providers:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },

  async POST(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)

      if (!currentUser.roles?.includes('ADMIN')) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const body = await req.json()
      const validatedBody = providerConfigSchema.parse(body)

      const provider = await prisma.providerConfig.create({
        data: {
          ...validatedBody,
          settings: validatedBody.settings as Prisma.InputJsonValue | undefined,
        },
      })

      return new Response(JSON.stringify(provider), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error creating provider:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },

  async PUT(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)

      if (!currentUser.roles?.includes('ADMIN')) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const { searchParams } = new URL(req.url)
      const providerId = searchParams.get('id')

      if (!providerId) {
        return new Response(
          JSON.stringify({ error: 'Provider ID is required' }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      const body = await req.json()
      const validatedBody = providerConfigSchema.partial().parse(body)

      const provider = await prisma.providerConfig.findUnique({
        where: { id: providerId, deletedAt: null },
      })

      if (!provider) {
        return new Response(JSON.stringify({ error: 'Provider not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Handle partial update - don't overwrite apiKey/bearerToken with empty string
      const updateData: Record<string, unknown> = {}
      for (const [key, value] of Object.entries(validatedBody)) {
        if (key === 'apiKey' || key === 'bearerToken') {
          if (typeof value === 'string' && value.length > 0) {
            updateData[key] = value
          }
        } else {
          updateData[key] = value
        }
      }

      const updatedProvider = await prisma.providerConfig.update({
        where: { id: providerId },
        data: updateData,
      })

      return new Response(JSON.stringify(updatedProvider), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error updating provider:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },

  async DELETE(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)

      if (!currentUser.roles?.includes('ADMIN')) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const { searchParams } = new URL(req.url)
      const providerId = searchParams.get('id')

      if (!providerId) {
        return new Response(
          JSON.stringify({ error: 'Provider ID is required' }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      const provider = await prisma.providerConfig.findUnique({
        where: { id: providerId, deletedAt: null },
      })

      if (!provider) {
        return new Response(JSON.stringify({ error: 'Provider not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Soft delete
      await prisma.providerConfig.update({
        where: { id: providerId },
        data: { deletedAt: new Date() },
      })

      return new Response(
        JSON.stringify({ message: 'Provider deleted successfully' }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    } catch (error) {
      console.error('Error deleting provider:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },

  async PATCH(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)

      if (!currentUser.roles?.includes('ADMIN')) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const { searchParams } = new URL(req.url)
      const providerId = searchParams.get('id')

      if (!providerId) {
        return new Response(
          JSON.stringify({ error: 'Provider ID is required' }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      const body = await req.json()
      const { enabled } = body

      if (typeof enabled !== 'boolean') {
        return new Response(
          JSON.stringify({ error: 'Enabled field must be boolean' }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      const provider = await prisma.providerConfig.findUnique({
        where: { id: providerId, deletedAt: null },
      })

      if (!provider) {
        return new Response(JSON.stringify({ error: 'Provider not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const updatedProvider = await prisma.providerConfig.update({
        where: { id: providerId },
        data: { enabled },
      })

      return new Response(JSON.stringify(updatedProvider), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error toggling provider:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}
