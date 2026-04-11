import type { Chat, Project } from '@generated/prisma'

/**
 * Page size for sidebar “load more” via WebSocket `fetch_sidebar_chats_more` (after deduping).
 */
export const SIDEBAR_LOAD_MORE_PAGE_SIZE = 10

export type SidebarSectionOrder =
  | { kind: 'project'; projectId: string; lastActivityAt: string }
  | { kind: 'no-project'; lastActivityAt: string }

/** Sidebar payload: latest chats per project / no-project bucket + counts for load-more. */
export type ChatSidebarSnapshot = {
  projects: Pick<Project, 'id' | 'name' | 'updatedAt'>[]
  sectionOrder: SidebarSectionOrder[]
  chatsByProjectId: Record<string, { items: Chat[]; rowCount: number }>
  noProjectChats: { items: Chat[]; rowCount: number }
  /** How many chats to show per step when expanding from already-loaded rows (matches initial bucket size). */
  uiPageSize: number
  /** How many chats were loaded per bucket in this snapshot (latest per project + recent-without-project). */
  fetchLimit: number
  /** Total chats for the user (for empty UI). */
  totalChatCount: number
}
