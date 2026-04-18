import type { WebsocketData } from '@/types/websocket'
import type { Message } from '@generated/prisma'

export interface WebSocketMessageChunk {
  type: string
  payload: unknown
}

export interface ActiveGenerationState {
  chatId: string
  userId: string
  messageId: string
  message: Message
  chunks: WebSocketMessageChunk[]
}

export interface UserWebSocketSession {
  connection?: Bun.ServerWebSocket<WebsocketData>
  generations: Record<string, AbortController>
  generationStates: Record<string, ActiveGenerationState>
}

const userSessions: Record<string, UserWebSocketSession> = {}

export function getOrCreateUserSession(userId: string): UserWebSocketSession {
  if (!userSessions[userId]) {
    userSessions[userId] = {
      connection: undefined,
      generations: {},
      generationStates: {},
    }
  }
  const session = userSessions[userId]
  if (!session.generations) {
    session.generations = {}
  }
  if (!session.generationStates) {
    session.generationStates = {}
  }
  return session
}

export function getUserSession(
  userId: string
): UserWebSocketSession | undefined {
  return userSessions[userId]
}

export function removeUserSession(userId: string): void {
  delete userSessions[userId]
}

export function clearUserGeneration(userId: string, chatId: string): void {
  const session = userSessions[userId]
  if (session) {
    if (session.generations) {
      delete session.generations[chatId]
    }
    if (session.generationStates) {
      delete session.generationStates[chatId]
    }
  }
}

export function isSessionEmpty(userId: string): boolean {
  const session = userSessions[userId]
  if (!session) return true
  return (
    !session.connection &&
    (!session.generations || Object.keys(session.generations).length === 0) &&
    (!session.generationStates ||
      Object.keys(session.generationStates).length === 0)
  )
}

export function getActiveGenerationState(
  userId: string,
  chatId: string
): ActiveGenerationState | undefined {
  const session = userSessions[userId]
  return session?.generationStates?.[chatId]
}

export function setUserConnection(
  userId: string,
  connection: Bun.ServerWebSocket<WebsocketData>
): void {
  const session = getOrCreateUserSession(userId)
  session.connection = connection
}

export function removeUserConnection(userId: string): void {
  const session = userSessions[userId]
  if (session) {
    session.connection = undefined
  }
}
