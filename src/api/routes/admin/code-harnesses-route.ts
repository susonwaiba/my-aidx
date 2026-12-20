import { prisma } from '@/api/lib/prisma'
import { getCurrentUser } from '@/api/lib/auth'

export const codeHarnessesRoute = {
  async GET(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)
      if (!currentUser.roles?.includes('ADMIN')) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const harnesses = await prisma.codeHarnessConfig.findMany({
        where: { deletedAt: null },
        orderBy: { label: 'asc' },
      })

      const result = await Promise.all(
        harnesses.map(async (harness) => {
          const models = await prisma.model.findMany({
            where: { harness: harness.name, deletedAt: null },
            orderBy: { label: 'asc' },
          })
          return {
            ...harness,
            models: models.map((m) => ({
              ...m,
              contextLength: m.contextLength ? Number(m.contextLength) : null,
              size: m.size ? Number(m.size) : null,
            })),
          }
        })
      )

      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error fetching code harnesses:', error)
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
      const harnessId = searchParams.get('id')

      if (!harnessId) {
        return new Response(
          JSON.stringify({ error: 'Code harness ID is required' }),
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

      const harness = await prisma.codeHarnessConfig.findUnique({
        where: { id: harnessId, deletedAt: null },
      })

      if (!harness) {
        return new Response(JSON.stringify({ error: 'Code harness not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const updated = await prisma.codeHarnessConfig.update({
        where: { id: harnessId },
        data: { enabled },
      })

      return new Response(JSON.stringify(updated), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error toggling code harness:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}

export const publicCodeHarnessesRoute = {
  async GET(_req: Request) {
    try {
      const harnesses = await prisma.codeHarnessConfig.findMany({
        where: { enabled: true, deletedAt: null },
        orderBy: { label: 'asc' },
      })

      return new Response(JSON.stringify(harnesses), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error fetching enabled code harnesses:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}
