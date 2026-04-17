import { serve } from 'bun'
import { apiRoutes } from '@/api/apiRoutes'
import { proxyBrowser } from '@/proxy/browser'
import { handleServerErrorResponse } from '@/lib/errors'
import { WebSocketManager } from '@/api/lib/websocket/websocket-manager'
import { env } from '@/env'
import { WebsocketData } from '@/types/websocket'

console.log('server.ts -> process.argv ->', process.argv)

export const createServer = (
  frontendRoutes: Record<string, any> | undefined = undefined
): Bun.Server<WebsocketData> => {
  console.log('frontendRoutes-->', frontendRoutes)
  const server: Bun.Server<WebsocketData> = serve({
    routes: {
      ...(frontendRoutes ?? {}),
      // Health checks
      '/api/health': new Response('OK'),
      '/api/ready': new Response('Ready', {
        headers: {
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

      // Only handle WebSocket upgrades for the /ws path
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
      drain() {},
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

  if (!frontendRoutes) {
    console.log(`🚀 API Server running at ${server.url}`)
  }

  return server
}

let canRunServer: boolean = process.env.NODE_ENV === 'production'
if (process.argv[1]) {
  if (process.argv[1]?.endsWith('src/index.tsx')) {
    canRunServer = false
  }
  if (process.argv[1]?.endsWith('src/server.ts')) {
    canRunServer = true
  } else if (process.argv[1]?.endsWith('server.js')) {
    canRunServer = true
  }
}

if (canRunServer) {
  createServer()
}
