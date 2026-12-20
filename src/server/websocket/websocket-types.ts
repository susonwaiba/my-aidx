import type { Chat } from '@prisma/client'
import type { ProjectFileListPayload } from '@/lib/project-file-list'

export interface WebSocketMessage {
  type: string
  payload: unknown
  token?: string
}

export interface WebSocketMessagePayload<T = unknown> {
  type: string
  payload: T
}

export interface ChatMessage {
  message: string
  model?: string
  chatId?: string
  projectId?: string
  token?: string
  config?: Record<string, unknown>
}

export interface CancelMessage {
  chatId: string
}

export interface FetchProjectPayload {
  id: string
}

export interface FetchSidebarChatsPayload {
  projectId?: string
}

export interface FetchSidebarChatsMorePayload {
  /** `null` = chats without a project */
  projectId: string | null
  skip: number
  limit: number
  requestId: string
}

export interface SidebarChatsMorePayload {
  requestId: string
  projectId: string | null
  items: Chat[]
  rowCount: number
  skip: number
}

export interface FetchChatMessagesPayload {
  chatId: string
  projectId?: string
}

export interface RegenerateMessagePayload {
  model?: string
  chatId: string
  messageId: string
  config?: Record<string, unknown>
}

export interface ForkChatPayload {
  chatId: string
  messageId: string
}

export interface EditMessagePayload {
  chatId: string
  messageId: string
  content: string
}

export interface LikeMessagePayload {
  chatId: string
  messageId: string
  value: number
}

export interface EditChatTitlePayload {
  chatId: string
  title: string
}

export interface ChatTitleUpdatedPayload {
  chatId: string
  title: string
}

export interface DeleteChatPayload {
  chatId: string
}

export interface ChatDeletedPayload {
  chatId: string
}

export interface ErrorPayload {
  message: string
}

export interface AuthenticatedPayload {
  userId: string
}

export interface CancelledPayload {
  chatId: string
}

export interface MessageLikeUpdatedPayload {
  messageId: string
  likeValue: number
  message: string
}

export interface ToastNotificationPayload {
  message: string
  type?: 'info' | 'success' | 'error' | 'warning'
}

export interface ProjectFileListUpdatedPayload {
  projectId: string
  fileList: ProjectFileListPayload
}

export interface AvailableModel {
  id: string
  code: string
  label: string
  description?: string | null
  provider: string | null
  features: string[]
  contextLength: number | null
  isDefault: boolean
  harness?: string | null
  providerConfigId?: string | null
}

export interface ConfigUpdatePayload {
  availableModels: AvailableModel[]
  defaultModel: string
}
