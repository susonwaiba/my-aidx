import { getCurrentUser } from '@/api/lib/auth'
import { env } from '@/env'
import { WEBSOCKET_EVENTS } from '../websocket-events'
import { getOrCreateUserSession } from '../websocket-sessions'
import type { WebSocketHandlerDeps } from '../websocket-handler-deps'
import { handleFetchConfig } from './model-handlers'

export async function handleAuthentication(
  deps: WebSocketHandlerDeps,
  payload: { token: string }
): Promise<void> {
  try {
    if (!payload.token) {
      throw new Error('No token provided')
    }

    const mockRequest = {
      headers: new Headers({
        Cookie: `${env.APP_KEY}_session_token=${payload.token}`,
      }),
    } as Request

    const user = await getCurrentUser(mockRequest)
    deps.setUserId(user.id)

    const session = getOrCreateUserSession(user.id)
    session.connection = deps.ws

    deps.send({
      type: WEBSOCKET_EVENTS.AUTHENTICATED,
      payload: { userId: user.id },
    })

    await handleFetchConfig(deps)
  } catch (error) {
    console.error('WebSocket authentication error:', error)
    deps.send({
      type: WEBSOCKET_EVENTS.ERROR,
      payload: {
        message:
          'Authentication failed: ' +
          (error instanceof Error ? error.message : 'Unknown error'),
      },
    })
  }
}
