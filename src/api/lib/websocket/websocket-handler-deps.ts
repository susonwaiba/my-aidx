import type { WebsocketData } from '@/types/websocket'
import type { WebSocketMessage } from './websocket-types'
import type { UserWebSocketSession } from './websocket-sessions'

/**
 * Dependencies passed into extracted WebSocket handlers so they stay testable
 * and the manager stays a thin connection lifecycle wrapper.
 */
export type WebSocketHandlerDeps = {
  ws: Bun.ServerWebSocket<WebsocketData>
  getUserId: () => string | null
  setUserId: (id: string) => void
  send: (message: WebSocketMessage) => void
  pushGenerationChunk: (
    session: UserWebSocketSession,
    chatId: string,
    chunk: WebSocketMessage
  ) => void
}
