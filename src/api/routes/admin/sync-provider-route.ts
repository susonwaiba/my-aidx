import { getCurrentUser } from '@/api/lib/auth'
import { syncModelsForProvider } from '@/llm/services/sync-model'
import { settingsRecord } from '@/lib/model-settings'
import { prisma } from '@/api/lib/prisma'

export const syncProviderRoute = {
  async POST(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)

      if (!currentUser.roles?.includes('ADMIN')) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const url = new URL(req.url)
      const providerId = url.searchParams.get('id')

      if (!providerId) {
        return new Response(JSON.stringify({ error: 'Provider ID required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })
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

      const count = await syncModelsForProvider({
        provider: provider.provider,
        apiKey: provider.apiKey || undefined,
        bearerToken: provider.bearerToken || undefined,
        baseUrl: provider.baseUrl || undefined,
        orgId: provider.orgId || undefined,
        settings: settingsRecord(provider.settings),
        providerConfigId: provider.id,
      })

      return new Response(
        JSON.stringify({ count, provider: provider.label }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    } catch (error) {
      console.error('Error syncing provider:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}