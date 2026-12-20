import { getCurrentUser } from '@/api/lib/auth'
import { syncCodeHarnessModels } from '@/llm/services/sync-code-harness-model'
import { prisma } from '@/api/lib/prisma'

export const syncCodeHarnessRoute = {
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
      const harnessId = url.searchParams.get('id')

      if (!harnessId) {
        return new Response(
          JSON.stringify({ error: 'Harness ID required' }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      const harness = await prisma.codeHarnessConfig.findUnique({
        where: { id: harnessId, deletedAt: null },
      })

      if (!harness) {
        return new Response(
          JSON.stringify({ error: 'Code harness not found' }),
          {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      const count = await syncCodeHarnessModels(harness.name)

      return new Response(
        JSON.stringify({ count, harness: harness.label }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    } catch (error) {
      console.error('Error syncing code harness:', error)
      return new Response(
        JSON.stringify({
          error: error instanceof Error ? error.message : 'Internal server error',
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    }
  },
}
