import { getTools } from '@/api/lib/llm/tools'
import { db } from '@/api/lib/db'
import { getCurrentUser } from '@/api/lib/auth'
import { setupDockerContainerForProject } from '@/api/lib/docker'
import { ProjectType } from '@/lib/project-type'

/**
 * Chat listing and message fetch for REST clients (TanStack Query).
 * Message send and generation use the WebSocket handlers instead.
 */
export const chatsRoute = {
  async GET(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)

      const { searchParams } = new URL(req.url)
      const chatId = searchParams.get('chatId')
      const projectId = searchParams.get('projectId')

      if (chatId) {
        const chat = await db.chat.findUnique({
          where: { id: chatId, userId: currentUser.id },
        })
        if (!chat) {
          return new Response(JSON.stringify({ error: 'Chat not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          })
        }

        let projectForGet = null as { type: ProjectType } | null
        if (chat?.projectId) {
          projectForGet = await db.project.findUnique({
            where: { id: chat.projectId, userId: currentUser.id },
            select: { type: true },
          })
          if (!projectForGet) {
            return new Response(
              JSON.stringify({ error: 'Project not found' }),
              {
                status: 404,
                headers: { 'Content-Type': 'application/json' },
              }
            )
          }
        }

        if (
          chat.projectId &&
          projectForGet?.type === ProjectType.DOCKER_CONTAINER_NEXTJS
        ) {
          setupDockerContainerForProject({
            userId: chat.userId,
            projectId: chat.projectId,
            onMessage: async () => {
              return Promise.resolve()
            },
          })
        }

        await getTools({
          projectId: chat.projectId ?? undefined,
          projectType: projectForGet?.type,
        })

        const messages = await db.message.findMany({
          where: {
            chatId: chat.id,
            userId: currentUser.id,
            deletedAt: null,
          },
          orderBy: {
            createdAt: 'asc',
          },
        })

        return new Response(JSON.stringify({ ...chat, messages }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const whereClause = {
        userId: currentUser.id,
        deletedAt: null,
        projectId: projectId ?? null,
      }

      const limitRaw = searchParams.get('limit')
      const offsetRaw = searchParams.get('offset')
      const limit = limitRaw ? Number.parseInt(limitRaw, 10) : undefined
      const offset = offsetRaw ? Number.parseInt(offsetRaw, 10) : 0

      if (limit !== undefined && Number.isFinite(limit) && limit > 0) {
        const take = Math.min(limit, 100)
        const skip = Number.isFinite(offset) && offset >= 0 ? offset : 0
        const [items, rowCount] = await Promise.all([
          db.chat.findMany({
            where: whereClause,
            orderBy: { updatedAt: 'desc' },
            take,
            skip,
          }),
          db.chat.count({ where: whereClause }),
        ])
        return new Response(JSON.stringify({ items, rowCount }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const chats = await db.chat.findMany({
        where: whereClause,
        orderBy: {
          updatedAt: 'desc',
        },
      })
      return new Response(JSON.stringify(chats), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error fetching chat:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}
