import { logoutRoute } from '@/api/routes/session/logout-route'
import { loginRoute } from '@/api/routes/session/login-route'
import { profileRoute } from '@/api/routes/session/profile-route'
import { refreshTokenRoute } from '@/api/routes/session/refresh-token-route'
import { chatsRoute } from '@/api/routes/chats/chats-route'
import { chatsSidebarRoute } from '@/api/routes/chats/chats-sidebar-route'
import { chatsForkRoute } from '@/api/routes/chats/chats-fork-route'
import { promptsRoute } from '@/api/routes/prompts/prompts-route'
import { projectsRoute } from '@/api/routes/projects/projects-route'
import { messagesRoute } from '@/api/routes/messages/messages-route'
import { agentRoute } from '@/api/routes/agent/agent-route'

export const apiRoutes = {
  '/api/login': loginRoute,
  '/api/refresh-token': refreshTokenRoute,
  '/api/logout': logoutRoute,
  '/api/profile': profileRoute,
  '/api/chats/sidebar': chatsSidebarRoute,
  '/api/chats': chatsRoute,
  '/api/chats/fork': chatsForkRoute,
  '/api/chats/:chatId/forks': chatsForkRoute,
  '/api/prompts': promptsRoute,
  '/api/projects': projectsRoute,
  '/api/messages': messagesRoute,

  '/api/agent': agentRoute,

  '/api/hello': {
    async GET(req: Request) {
      return Response.json({
        message: 'Hello, world!',
        method: 'GET',
      })
    },
    async PUT(req: Request) {
      return Response.json({
        message: 'Hello, world!',
        method: 'PUT',
      })
    },
  },

  '/api/hello/:name': async (req: Request & { params: { name: string } }) => {
    const params = req.params
    const name = params['name'] as string
    return Response.json({
      message: `Hello, ${name}!`,
    })
  },

  '/api/*': async () => {
    return Response.json(
      {
        status: 404,
        message: `Route not found`,
      },
      {
        status: 404,
      }
    )
  },
}
