import { WebsocketData } from '@/types/websocket'
import { WEBSOCKET_EVENTS } from './websocket-events'
import type { WebSocketMessage } from './websocket-types'
import {
  getUserSession,
  isSessionEmpty,
  removeUserConnection,
  type UserWebSocketSession,
} from './websocket-sessions'
import type { WebSocketHandlerDeps } from './websocket-handler-deps'
import { handleAuthentication } from './websocket-handlers/auth-handler'
import { dispatchWebSocketMessage } from './websocket-handlers/dispatch'

export class WebSocketManager {
  private ws: Bun.ServerWebSocket<WebsocketData>
  private userId: string | null = null

  constructor(ws: Bun.ServerWebSocket<WebsocketData>) {
    this.ws = ws
    this.setupEventHandlers()
  }

  get userIdValue(): string | null {
    return this.userId
  }

  private getDeps(): WebSocketHandlerDeps {
    return {
      ws: this.ws,
      getUserId: () => this.userId,
      setUserId: (id: string) => {
        this.userId = id
      },
      send: (message: WebSocketMessage) => {
        this.sendMessage(message)
      },
      pushGenerationChunk: (
        session: UserWebSocketSession,
        chatId: string,
        chunk: WebSocketMessage
      ) => {
        this.pushGenerationChunk(session, chatId, chunk)
      },
    }
  }

  private setupEventHandlers() {
    this.sendMessage({
      type: WEBSOCKET_EVENTS.CONNECTED,
      payload: { message: 'Connected to chat server' },
    })
  }

  public async handleIncomingMessage(message: unknown) {
    try {
      const data: WebSocketMessage =
        typeof message === 'string' ? JSON.parse(message) : message

      if (!this.userId && this.ws.data.token) {
        await handleAuthentication(this.getDeps(), {
          token: this.ws.data.token,
        })
        if (this.userId) {
          await dispatchWebSocketMessage(this.getDeps(), data)
        }
      } else if (!this.userId) {
        this.sendMessage({
          type: WEBSOCKET_EVENTS.ERROR,
          payload: {
            message: 'Not authenticated. Please provide a valid token.',
          },
        })
      } else {
        await dispatchWebSocketMessage(this.getDeps(), data)
      }
    } catch (error) {
      console.error('Error parsing WebSocket message:', error)
      this.sendMessage({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Invalid message format' },
      })
    }
  }

  private pushGenerationChunk(
    session: UserWebSocketSession,
    chatId: string,
    chunk: WebSocketMessage
  ): void {
    this.sendMessage(chunk)
    const state = session.generationStates[chatId]
    if (state) {
      state.chunks.push(chunk)
    }
  }

  public sendMessage(message: WebSocketMessage) {
    try {
      let targetWs = this.ws
      if (this.userId) {
        const session = getUserSession(this.userId)
        if (session?.connection) {
          targetWs = session.connection
        }
      }

      targetWs.send(JSON.stringify(message))
    } catch (error) {
      console.error('Error sending WebSocket message:', error)
    }
  }

  public cleanup() {
    if (this.userId) {
      removeUserConnection(this.userId)
      if (isSessionEmpty(this.userId)) {
        const session = getUserSession(this.userId)
        if (session) {
          session.generations = {}
          session.generationStates = {}
        }
      }
    }
  }
}
