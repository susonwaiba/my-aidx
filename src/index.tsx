import { serve } from 'bun'
import { apiRoutes } from '@/api/apiRoutes'
import { handleServerErrorResponse } from '@/lib/errors'
import index from './index.html'
import { env } from '@/env'

const server = serve({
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
  },
  // fetch() {
  //   return new Response(`404!`, {
  //     status: 404,
  //     headers: {
  //       'Content-Type': 'text/plain',
  //     },
  //   })
  // },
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
