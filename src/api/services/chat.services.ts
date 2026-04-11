import { db } from '@/api/lib/db'
import type { Chat } from '@generated/prisma'
import type { ChatSidebarSnapshot } from '@/types/chat-sidebar'

/** Latest chats loaded per project / “Recent chats” bucket in the initial sidebar snapshot. */
export const SIDEBAR_CHATS_PER_BUCKET = 3
/** How many chats to reveal per “load more” step in the sidebar (matches bucket size). */
export const SIDEBAR_UI_PAGE_SIZE = 3

/**
 * Sidebar: latest `chatsPerBucket` chats per project and for no-project (parallel queries);
 * `groupBy` + `count` for row totals (load-more past the initial batch).
 */
export async function getSidebarSnapshot(
  userId: string,
  options?: { chatsPerBucket?: number; uiPageSize?: number }
): Promise<ChatSidebarSnapshot> {
  const chatsPerBucket = Math.min(
    20,
    Math.max(1, options?.chatsPerBucket ?? SIDEBAR_CHATS_PER_BUCKET)
  )
  const uiPageSize = Math.min(
    20,
    Math.max(1, options?.uiPageSize ?? SIDEBAR_UI_PAGE_SIZE)
  )

  const chatWhere = { userId, deletedAt: null }

  const [projects, countRows, totalChatCount] = await Promise.all([
    db.project.findMany({
      where: { userId, deletedAt: null },
      select: { id: true, name: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    }),
    db.chat.groupBy({
      by: ['projectId'],
      where: chatWhere,
      _count: { _all: true },
    }),
    db.chat.count({ where: chatWhere }),
  ])

  const countByProjectId = new Map<string | null, number>()
  for (const row of countRows) {
    countByProjectId.set(row.projectId, row._count._all)
  }

  const [projectChatLists, noProjectItems] = await Promise.all([
    Promise.all(
      projects.map((project) =>
        db.chat.findMany({
          where: {
            userId,
            projectId: project.id,
            deletedAt: null,
          },
          orderBy: { updatedAt: 'desc' },
          take: chatsPerBucket,
        })
      )
    ),
    db.chat.findMany({
      where: {
        userId,
        projectId: null,
        deletedAt: null,
      },
      orderBy: { updatedAt: 'desc' },
      take: chatsPerBucket,
    }),
  ])

  const chatsByProjectId: ChatSidebarSnapshot['chatsByProjectId'] = {}
  const projectSections: ChatSidebarSnapshot['sectionOrder'] = []

  for (let i = 0; i < projects.length; i++) {
    const project = projects[i]
    const items = projectChatLists[i] ?? []
    const rowCount = countByProjectId.get(project.id) ?? 0
    chatsByProjectId[project.id] = { items, rowCount }
    const lastChatAt = items[0]?.updatedAt
    const lastActivityAt = lastChatAt ?? project.updatedAt
    projectSections.push({
      kind: 'project',
      projectId: project.id,
      lastActivityAt: lastActivityAt.toISOString(),
    })
  }

  const noRowCount = countByProjectId.get(null) ?? 0
  const noProjectLastActivity = noProjectItems[0]?.updatedAt ?? new Date(0)

  const noProjectSection = {
    kind: 'no-project' as const,
    lastActivityAt: noProjectLastActivity.toISOString(),
  }

  const sectionOrder: ChatSidebarSnapshot['sectionOrder'] = [
    ...projectSections,
    noProjectSection,
  ].sort(
    (a, b) =>
      new Date(b.lastActivityAt).getTime() -
      new Date(a.lastActivityAt).getTime()
  )

  return {
    projects,
    sectionOrder,
    chatsByProjectId,
    noProjectChats: { items: noProjectItems, rowCount: noRowCount },
    uiPageSize,
    fetchLimit: chatsPerBucket,
    totalChatCount,
  }
}

const SIDEBAR_MORE_MAX_TAKE = 50

/**
 * Paginated chats for one sidebar bucket (project or no-project), ordered by `updatedAt` desc.
 */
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
    db.chat.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip,
      take,
    }),
    db.chat.count({ where }),
  ])
  return { items, rowCount }
}
