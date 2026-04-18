import { WEBSOCKET_EVENTS } from '../websocket-events'
import type { WebSocketHandlerDeps } from '../websocket-handler-deps'

export function sendAuthRequired(deps: WebSocketHandlerDeps): void {
  deps.send({
    type: WEBSOCKET_EVENTS.ERROR,
    payload: {
      message: 'Not authenticated. Please provide a valid token.',
    },
  })
}

export function sendUnknownModel(deps: WebSocketHandlerDeps): void {
  deps.send({
    type: WEBSOCKET_EVENTS.ERROR,
    payload: { message: 'Unknown model!' },
  })
}
