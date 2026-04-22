import type { Chat } from '@prisma/client'
import type { SidebarData } from '@/types/chat-sidebar'
import type { SidebarSectionOrder } from '@/types/chat-sidebar'

export type ChatSidebarExtrasState = {
  byProjectId: Record<string, Chat[]>
  noProject: Chat[]
}

export function mergeSidebarDataWithExtras(
  sidebarItems: Chat[],
  extraItems: Chat[]
): Chat[] {
  if (extraItems.length === 0) {
    return sidebarItems.slice()
  }
  const sidebarIds = new Set(sidebarItems.map((c) => c.id))
  const extrasOnly = extraItems.filter((c) => !sidebarIds.has(c.id))
  const seenExtra = new Set<string>()
  const dedupedExtras: Chat[] = []
  for (const c of extrasOnly) {
    if (seenExtra.has(c.id)) {
      continue
    }
    seenExtra.add(c.id)
    dedupedExtras.push(c)
  }
  return [...sidebarItems, ...dedupedExtras]
}

export function filterExtraPageAppend(
  sidebarData: SidebarData,
  projectId: string | null,
  currentExtras: Chat[],
  pageItems: Chat[]
): Chat[] {
  const seen = new Set<string>()
  const sidebarBucket =
    projectId === null
      ? sidebarData.noProjectChats.items
      : (sidebarData.chatsByProjectId[projectId]?.items ?? [])
  for (const c of sidebarBucket) {
    seen.add(c.id)
  }
  for (const c of currentExtras) {
    seen.add(c.id)
  }
  const out: Chat[] = []
  for (const c of pageItems) {
    if (seen.has(c.id)) {
      continue
    }
    seen.add(c.id)
    out.push(c)
  }
  return out
}

export function pruneExtrasForSidebarData(
  sidebarData: SidebarData,
  extras: ChatSidebarExtrasState
): ChatSidebarExtrasState {
  const projectIds = new Set(sidebarData.projects.map((p) => p.id))
  const byProjectId: Record<string, Chat[]> = {}
  for (const [projectId, list] of Object.entries(extras.byProjectId)) {
    if (!projectIds.has(projectId)) {
      continue
    }
    const bucket = sidebarData.chatsByProjectId[projectId]
    if (!bucket) {
      continue
    }
    const snapIds = new Set(bucket.items.map((c) => c.id))
    const filtered = list.filter((c) => !snapIds.has(c.id))
    if (filtered.length > 0) {
      byProjectId[projectId] = filtered
    }
  }
  const noSnapIds = new Set(sidebarData.noProjectChats.items.map((c) => c.id))
  const noProject = extras.noProject.filter((c) => !noSnapIds.has(c.id))
  return { byProjectId, noProject }
}

export function findChatInSidebarData(
  sidebarData: SidebarData,
  chatId: string
): Chat | undefined {
  for (const { items } of Object.values(sidebarData.chatsByProjectId)) {
    const found = items.find((c) => c.id === chatId)
    if (found) {
      return found
    }
  }
  return sidebarData.noProjectChats.items.find((c) => c.id === chatId)
}

function chatUpdatedAtMs(chat: Chat): number {
  return new Date(chat.updatedAt).getTime()
}

function cloneSidebarDataForMutation(data: SidebarData): SidebarData {
  const chatsByProjectId: SidebarData['chatsByProjectId'] = {}
  for (const [pid, bucket] of Object.entries(data.chatsByProjectId)) {
    chatsByProjectId[pid] = {
      items: [...bucket.items],
      rowCount: bucket.rowCount,
    }
  }
  return {
    ...data,
    projects: [...data.projects],
    sectionOrder: data.sectionOrder.map((s) => ({ ...s })),
    chatsByProjectId,
    noProjectChats: {
      items: [...data.noProjectChats.items],
      rowCount: data.noProjectChats.rowCount,
    },
  }
}

function sortSectionOrderByActivity(
  order: SidebarSectionOrder[]
): SidebarSectionOrder[] {
  return [...order].sort(
    (a, b) =>
      new Date(b.lastActivityAt).getTime() -
      new Date(a.lastActivityAt).getTime()
  )
}

function bumpSectionActivity(
  order: SidebarSectionOrder[],
  projectId: string | null,
  updatedAtMs: number
): SidebarSectionOrder[] {
  const iso = new Date(updatedAtMs).toISOString()
  return order.map((s) => {
    if (projectId && s.kind === 'project' && s.projectId === projectId) {
      return { ...s, lastActivityAt: iso }
    }
    if (!projectId && s.kind === 'no-project') {
      return { ...s, lastActivityAt: iso }
    }
    return s
  })
}

export function prependChatToSidebarData(
  data: SidebarData,
  chat: Chat
): SidebarData | null {
  const next = cloneSidebarDataForMutation(data)
  const limit = next.fetchLimit
  const chatProjectId = chat.projectId

  if (chatProjectId) {
    const bucket = next.chatsByProjectId[chatProjectId]
    if (!bucket) {
      return null
    }
    const hadChat = bucket.items.some((c) => c.id === chat.id)
    const mergedItems = [chat, ...bucket.items.filter((c) => c.id !== chat.id)]
    bucket.items = mergedItems.slice(0, limit)
    if (!hadChat) {
      bucket.rowCount += 1
      next.totalChatCount += 1
    }
  } else {
    const bucket = next.noProjectChats
    const hadChat = bucket.items.some((c) => c.id === chat.id)
    const mergedItems = [chat, ...bucket.items.filter((c) => c.id !== chat.id)]
    bucket.items = mergedItems.slice(0, limit)
    if (!hadChat) {
      bucket.rowCount += 1
      next.totalChatCount += 1
    }
  }

  const updatedAtMs = chatUpdatedAtMs(chat)
  next.sectionOrder = sortSectionOrderByActivity(
    bumpSectionActivity(next.sectionOrder, chatProjectId, updatedAtMs)
  )
  return next
}

export function upsertChatInSidebarData(
  data: SidebarData,
  chat: Chat
): SidebarData {
  const next = cloneSidebarDataForMutation(data)
  let changed = false

  for (const pid of Object.keys(next.chatsByProjectId)) {
    const bucket = next.chatsByProjectId[pid]
    if (!bucket) {
      continue
    }
    const idx = bucket.items.findIndex((c) => c.id === chat.id)
    if (idx !== -1) {
      bucket.items[idx] = chat
      changed = true
      break
    }
  }

  if (!changed) {
    const idx = next.noProjectChats.items.findIndex((c) => c.id === chat.id)
    if (idx !== -1) {
      next.noProjectChats.items[idx] = chat
      changed = true
    }
  }

  if (changed) {
    const updatedAtMs = chatUpdatedAtMs(chat)
    next.sectionOrder = sortSectionOrderByActivity(
      bumpSectionActivity(next.sectionOrder, chat.projectId, updatedAtMs)
    )
  }

  return next
}

export function replaceChatInSidebarExtras(
  extras: ChatSidebarExtrasState,
  chat: Chat
): ChatSidebarExtrasState {
  const byProjectId: Record<string, Chat[]> = {}
  for (const [pid, list] of Object.entries(extras.byProjectId)) {
    byProjectId[pid] = list.map((c) => (c.id === chat.id ? chat : c))
  }
  return {
    byProjectId,
    noProject: extras.noProject.map((c) => (c.id === chat.id ? chat : c)),
  }
}

