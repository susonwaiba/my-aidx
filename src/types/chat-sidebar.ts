import type { Chat, Project } from '@generated/prisma'

export const SIDEBAR_LOAD_MORE_PAGE_SIZE = 10

export type SidebarSectionOrder =
  | { kind: 'project'; projectId: string; lastActivityAt: string }
  | { kind: 'no-project'; lastActivityAt: string }

export type SidebarData = {
  projects: Project[]
  sectionOrder: SidebarSectionOrder[]
  chatsByProjectId: Record<string, { items: Chat[]; rowCount: number }>
  noProjectChats: { items: Chat[]; rowCount: number }
  uiPageSize: number
  fetchLimit: number
  totalChatCount: number
}