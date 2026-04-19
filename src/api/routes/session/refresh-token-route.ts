import { UnauthorizedError } from '@/lib/errors'
import { BunRequest } from 'bun'
import { env } from '@/env'
import { prisma } from '@/api/lib/prisma'
import {
  generateAccessToken,
  TOKEN_EXPIRES_IN,
  getCurrentUser,
} from '@/api/lib/auth'

export const refreshTokenRoute = {
  async GET(req: BunRequest) {
    const cookies = req.cookies
    const cookieKey = `${env.APP_KEY}_session_token`

    try {
      // Verify the current token
      const currentUser = await getCurrentUser(req)

      if (!currentUser?.id) {
        throw new UnauthorizedError('Unauthorized: Invalid token')
      }

      // Verify user still exists in database
      const user = await prisma.user.findUnique({
        where: { id: currentUser.id },
      })

      if (!user) {
        throw new UnauthorizedError('Unauthorized: User not found')
      }

      // Generate new token using helper function
      const newToken = generateAccessToken(user)

      // Set new token as cookie
      cookies.set(cookieKey, newToken, {
        maxAge: TOKEN_EXPIRES_IN,
        httpOnly: false,
        secure: false,
        path: '/',
      })

      const res = {
        token: newToken,
        message: 'Token refreshed successfully',
      }

      return Response.json(res)
    } catch {
      throw new UnauthorizedError('Unauthorized: Invalid token')
    }
  },
}
