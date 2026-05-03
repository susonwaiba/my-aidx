import { logoutRoute } from '@/api/routes/session/logout-route'
import { loginRoute } from '@/api/routes/session/login-route'
import { profileRoute } from '@/api/routes/session/profile-route'
import { refreshTokenRoute } from '@/api/routes/session/refresh-token-route'
import { projectsRoute } from '@/api/routes/projects/projects-route'
import { promptsRoute } from '@/api/routes/prompts/prompts-route'
import { chatsForkRoute } from '@/api/routes/chats/chats-fork-route'
import { searchRoute } from '@/api/routes/search/search-route'

export const apiRoutes = {
  '/api/login': loginRoute,
  '/api/refresh-token': refreshTokenRoute,
  '/api/logout': logoutRoute,
  '/api/profile': profileRoute,
  '/api/projects': projectsRoute,
  '/api/prompts': promptsRoute,
  '/api/chats/forks': chatsForkRoute,
  '/api/chats/:chatId/forks': chatsForkRoute,
  '/api/search': searchRoute,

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
