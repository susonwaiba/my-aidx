import { prisma } from '@/api/lib/prisma'
import { getCurrentUser } from '@/api/lib/auth'

export const searchRoute = {
  async GET(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)
      const { searchParams } = new URL(req.url)
      const query = searchParams.get('q')

      if (!query || query.trim().length === 0) {
        return new Response(
          JSON.stringify({ projects: [], chats: [] }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      const [projects, chats] = await Promise.all([
        prisma.project.findMany({
          where: {
            userId: currentUser.id,
            deletedAt: null,
            name: {
              contains: query.trim(),
              mode: 'insensitive',
            },
          },
          orderBy: {
            updatedAt: 'desc',
          },
          take: 20,
        }),
        prisma.chat.findMany({
          where: {
            userId: currentUser.id,
            deletedAt: null,
            title: {
              contains: query.trim(),
              mode: 'insensitive',
            },
          },
          include: {
            Project: {
              select: { id: true, name: true },
            },
          },
          orderBy: {
            updatedAt: 'desc',
          },
          take: 50,
        }),
      ])

      return new Response(
        JSON.stringify({ projects, chats }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    } catch (error) {
      console.error('Error searching:', error)
      return new Response(
        JSON.stringify({ error: 'Internal server error' }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    }
  },
}
