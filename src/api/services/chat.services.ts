import { prisma } from '@/api/lib/prisma'
import type { Chat } from '@prisma/client'
import type { SidebarData } from '@/types/chat-sidebar'

export const SIDEBAR_CHATS_PER_BUCKET = 3
export const SIDEBAR_UI_PAGE_SIZE = 3
const SIDEBAR_MORE_MAX_TAKE = 50

export async function getSidebarSnapshot(
  userId: string,
  options?: { chatsPerBucket?: number; uiPageSize?: number }
): Promise<SidebarData> {
  const chatsPerBucket = Math.min(
    20,
    Math.max(1, options?.chatsPerBucket ?? SIDEBAR_CHATS_PER_BUCKET)
  )
  const uiPageSize = Math.min(
    20,
    Math.max(1, options?.uiPageSize ?? SIDEBAR_UI_PAGE_SIZE)
  )

  const chatWhere = { userId, deletedAt: null }

  const [projectsWithChats, noProjectChats, totalChatCount, allChatCounts] =
    await Promise.all([
      prisma.project.findMany({
        where: { userId, deletedAt: null },
        include: {
          Chat: {
            where: { deletedAt: null },
            orderBy: { updatedAt: 'desc' },
            take: chatsPerBucket,
          },
        },
      }),
      prisma.chat.findMany({
        where: { ...chatWhere, projectId: null },
        orderBy: { updatedAt: 'desc' },
        take: chatsPerBucket,
      }),
      prisma.chat.count({ where: chatWhere }),
      prisma.chat.groupBy({
        by: ['projectId'],
        where: chatWhere,
        _count: { _all: true },
      }),
    ])

  const chatsByProjectId: SidebarData['chatsByProjectId'] = {}
  const projectSections: SidebarData['sectionOrder'] = []
  const countByProjectId = new Map(
    allChatCounts.map((r) => [r.projectId, r._count._all])
  )

  for (const project of projectsWithChats) {
    const items = project.Chat as Chat[]
    chatsByProjectId[project.id] = {
      items,
      rowCount: countByProjectId.get(project.id) ?? 0,
    }
    const lastActivityAt = items[0]?.updatedAt ?? project.updatedAt
    projectSections.push({
      kind: 'project',
      projectId: project.id,
      lastActivityAt: lastActivityAt.toISOString(),
    })
  }

  const noRowCount = countByProjectId.get(null) ?? 0

  const sectionOrder: SidebarData['sectionOrder'] = [
    ...projectSections,
    {
      kind: 'no-project' as const,
      lastActivityAt: noProjectChats[0]?.updatedAt.toISOString(),
    },
  ].sort(
    (a, b) =>
      new Date(b.lastActivityAt).getTime() -
      new Date(a.lastActivityAt).getTime()
  )

  return {
    projects: projectsWithChats,
    sectionOrder,
    chatsByProjectId,
    noProjectChats: { items: noProjectChats, rowCount: noRowCount },
    uiPageSize,
    fetchLimit: chatsPerBucket,
    totalChatCount,
  }
}

export async function getSidebarChatsMore(
  userId: string,
  params: {
    projectId: string | null
    skip: number
    take: number
  }
): Promise<{ items: Chat[]; rowCount: number }> {
  const where =
    params.projectId === null
      ? { userId, deletedAt: null, projectId: null }
      : { userId, deletedAt: null, projectId: params.projectId }

  const take = Math.min(
    SIDEBAR_MORE_MAX_TAKE,
    Math.max(1, Math.floor(params.take))
  )
  const skip = Math.max(0, Math.floor(params.skip))

  const [items, rowCount] = await Promise.all([
    prisma.chat.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip,
      take,
    }),
    prisma.chat.count({ where }),
  ])

  return { items, rowCount }
}
