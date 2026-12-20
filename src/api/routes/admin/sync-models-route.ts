import { getCurrentUser } from '@/api/lib/auth'
import { syncModelsForProvider } from '@/llm/services/sync-model'
import { settingsRecord } from '@/lib/model-settings'
import { prisma } from '@/api/lib/prisma'

export const syncModelsRoute = {
  async POST(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)

      if (!currentUser.roles?.includes('ADMIN')) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Get enabled providers
      const providers = await prisma.providerConfig.findMany({
        where: { enabled: true, deletedAt: null },
      })

      let totalSynced = 0
      const failed: string[] = []
      for (const provider of providers) {
        try {
          const count = await syncModelsForProvider({
            provider: provider.provider,
            apiKey: provider.apiKey || undefined,
            bearerToken: provider.bearerToken || undefined,
            baseUrl: provider.baseUrl || undefined,
            orgId: provider.orgId || undefined,
            settings: settingsRecord(provider.settings),
            providerConfigId: provider.id,
          })
          totalSynced += count
        } catch (error) {
          console.error(`Failed to sync ${provider.provider}:`, error)
          failed.push(provider.label)
        }
      }

      return new Response(
        JSON.stringify({
          count: totalSynced,
          providers: providers.length,
          failed,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    } catch (error) {
      console.error('Error syncing models:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}
