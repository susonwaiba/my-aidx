import { serve } from 'bun'
import index from './index.html'
import { apiRoutes } from './api/apiRoutes'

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
    return new Response(`Internal Error: ${error.message}`, {
      status: 500,
      headers: {
        'Content-Type': 'text/plain',
      },
    })
  },

  development: process.env.NODE_ENV !== 'production',
})

console.log(`🚀 Server running at ${server.url}`)
