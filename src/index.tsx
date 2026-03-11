import { serve } from 'bun'
import { apiRoutes } from '@/api/apiRoutes'
import { proxyBrowser } from '@/proxy/browser'
import { UnauthorizedError, handleServerErrorResponse } from '@/lib/errors'
import { WebSocketManager } from '@/api/lib/websocket/websocket-manager'
import index from './index.html'
import { env } from '@/env'
import { WebsocketData } from '@/types/websocket'

const server: Bun.Server<WebsocketData> = serve({
  routes: {
    // Serve index.html for all unmatched routes.
    '/*': index,
    // Health checks
    '/api/health': new Response('OK'),
    '/api/ready': new Response('Ready', {
      headers: {
        // Pass custom headers
        'X-Ready': '1',
      },
    }),
    // API routes
    ...apiRoutes,
    // Proxy routes
    ...proxyBrowser,
  } as any,
  fetch(req) {
    const url = new URL(req.url)

    // Only handle WebSocket upgrades for the /ws/chat path
    if (url.pathname === '/ws') {
      const token = url.searchParams.get('token')
      const success = server.upgrade(req, {
        data: { token: token ?? undefined },
      })
      if (success) {
        // Bun automatically returns a 101 Switching Protocols
        // if the upgrade succeeds
        return undefined
      }
    }

    return new Response(`404`, {
      status: 404,
      headers: {
        'Content-Type': 'text/plain',
      },
    })
  },
  websocket: {
    open(ws: Bun.ServerWebSocket<WebsocketData>) {
      const manager = new WebSocketManager(ws as any)
      // Store the manager with the WebSocket for later use
      ;(ws as any).manager = manager
    },
    message(ws, message) {
      const manager = (ws as any).manager
      if (manager) {
        manager.handleIncomingMessage(message)
      }
    },
    close(ws, code, reason) {
      // console.log('WebSocket closed:', ws, code, reason)
      const manager = (ws as any).manager
      if (manager) {
        manager.cleanup()
      }
    },
    drain() {
      console.log('WebSocket drain event')
    },
  },
  // Global error handler
  error(error) {
    console.error(error)
    const res = handleServerErrorResponse(error)
    return (
      res ??
      new Response(`Internal Error: ${error.message}`, {
        status: 500,
        headers: {
          'Content-Type': 'text/plain',
        },
      })
    )
  },

  development: env.NODE_ENV !== 'production',
  port: env.PORT ?? '3000',
})

console.log(`🚀 Server running at ${server.url}`)
