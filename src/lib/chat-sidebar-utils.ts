import type { Chat } from '@generated/prisma'
import type { ChatSidebarSnapshot } from '@/types/chat-sidebar'
import type { SidebarSectionOrder } from '@/types/chat-sidebar'

/** Paginated chats loaded after the snapshot bucket (per project / no-project). */
export type ChatSidebarExtrasState = {
  byProjectId: Record<string, Chat[]>
  noProject: Chat[]
}

/**
 * Snapshot rows win over extras with the same id (fresh server fields, single list row).
 * Extras are also deduped by id so pagination cannot repeat the same chat.
 */
export function mergeSnapshotWithExtras(
  snapshotItems: Chat[],
  extraItems: Chat[]
): Chat[] {
  if (extraItems.length === 0) {
    return snapshotItems.slice()
  }
  const snapshotIds = new Set(snapshotItems.map((c) => c.id))
  const extrasOnly = extraItems.filter((c) => !snapshotIds.has(c.id))
  const seenExtra = new Set<string>()
  const dedupedExtras: Chat[] = []
  for (const c of extrasOnly) {
    if (seenExtra.has(c.id)) {
      continue
    }
    seenExtra.add(c.id)
    dedupedExtras.push(c)
  }
  return [...snapshotItems, ...dedupedExtras]
}

/**
 * Rows from GET /chats load-more that are not already in the RECENT_CHATS snapshot bucket or extras.
 * Uses latest snapshot so a new chat pushed over the socket is not appended again from pagination.
 */
export function filterExtraPageAppend(
  snapshot: ChatSidebarSnapshot,
  projectId: string | null,
  currentExtras: Chat[],
  pageItems: Chat[]
): Chat[] {
  const seen = new Set<string>()
  const snapshotBucket =
    projectId === null
      ? snapshot.noProjectChats.items
      : snapshot.chatsByProjectId[projectId]?.items ?? []
  for (const c of snapshotBucket) {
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

/**
 * Drop extras that duplicate snapshot bucket rows so pagination offsets stay valid after refetch.
 */
export function pruneExtrasForSnapshot(
  snapshot: ChatSidebarSnapshot,
  extras: ChatSidebarExtrasState
): ChatSidebarExtrasState {
  const projectIds = new Set(snapshot.projects.map((p) => p.id))
  const byProjectId: Record<string, Chat[]> = {}
  for (const [projectId, list] of Object.entries(extras.byProjectId)) {
    if (!projectIds.has(projectId)) {
      continue
    }
    const bucket = snapshot.chatsByProjectId[projectId]
    if (!bucket) {
      continue
    }
    const snapIds = new Set(bucket.items.map((c) => c.id))
    const filtered = list.filter((c) => !snapIds.has(c.id))
    if (filtered.length > 0) {
      byProjectId[projectId] = filtered
    }
  }
  const noSnapIds = new Set(snapshot.noProjectChats.items.map((c) => c.id))
  const noProject = extras.noProject.filter((c) => !noSnapIds.has(c.id))
  return { byProjectId, noProject }
}

export function findChatInSnapshot(
  snapshot: ChatSidebarSnapshot,
  chatId: string
): Chat | undefined {
  for (const { items } of Object.values(snapshot.chatsByProjectId)) {
    const found = items.find((c) => c.id === chatId)
    if (found) {
      return found
    }
  }
  return snapshot.noProjectChats.items.find((c) => c.id === chatId)
}

function chatUpdatedAtMs(chat: Chat): number {
  return new Date(chat.updatedAt).getTime()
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

function cloneSnapshotForMutation(
  snapshot: ChatSidebarSnapshot
): ChatSidebarSnapshot {
  const chatsByProjectId: ChatSidebarSnapshot['chatsByProjectId'] = {}
  for (const [pid, bucket] of Object.entries(snapshot.chatsByProjectId)) {
    chatsByProjectId[pid] = {
      items: [...bucket.items],
      rowCount: bucket.rowCount,
    }
  }
  return {
    ...snapshot,
    projects: [...snapshot.projects],
    sectionOrder: snapshot.sectionOrder.map((s) => ({ ...s })),
    chatsByProjectId,
    noProjectChats: {
      items: [...snapshot.noProjectChats.items],
      rowCount: snapshot.noProjectChats.rowCount,
    },
  }
}

/**
 * Prepends a newly created chat to the correct snapshot bucket (front of list).
 * Returns `null` if the project bucket is missing (caller should refetch the full sidebar).
 */
export function prependChatToSidebarSnapshot(
  snapshot: ChatSidebarSnapshot,
  chat: Chat
): ChatSidebarSnapshot | null {
  const next = cloneSnapshotForMutation(snapshot)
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

/**
 * Updates an existing chat row inside snapshot buckets (e.g. title / isGenerating).
 */
export function upsertChatInSidebarSnapshot(
  snapshot: ChatSidebarSnapshot,
  chat: Chat
): ChatSidebarSnapshot {
  const next = cloneSnapshotForMutation(snapshot)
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

/** Replace a chat row inside paginated “extras” lists by id. */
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
