import { env } from '@/env'
import { BunRequest } from 'bun'

export const logoutRoute = {
  async GET(req: BunRequest) {
    // Delete the user_id cookie
    req.cookies.delete(`${env.APP_KEY}_session_token`, {
      path: '/',
    })

    // Redirect to the login page
    return Response.redirect(`${env.BASE_URL}/login`, 302)
  },
}
