import { env } from '@/env'
import { AuthUser } from '@/types/auth'
import { User } from '@generated/prisma'
import jwt from 'jsonwebtoken'
import { UnauthorizedError } from '@/lib/errors'

export const TOKEN_EXPIRES_IN = 60 * 60 * 24 * 7 // 1 week

export function generateAccessToken(user: User): string {
  const authUser: AuthUser = {
    ...user,
    sub: user.id,
    passwordHash: undefined,
  }
  const token = jwt.sign(authUser, env.APP_SECRET, {
    expiresIn: TOKEN_EXPIRES_IN,
  })
  return token
}

export function verifyAccessToken(token: string): AuthUser {
  const decoded = jwt.verify(token, env.APP_SECRET) as AuthUser
  return decoded
}

export function getCurrentUser(req: Request): AuthUser {
  const cookies = req.headers.get('cookie')
  if (!cookies) {
    throw new UnauthorizedError('Unauthorized: No session found')
  }

  const cookiePairs = cookies.split(';').map((pair) => pair.trim().split('='))
  const sessionToken = cookiePairs.find(
    ([name]) => name === `${env.APP_KEY}_session_token`
  )?.[1]

  if (!sessionToken) {
    throw new UnauthorizedError('Unauthorized: No session token found')
  }

  try {
    const decoded = verifyAccessToken(sessionToken)
    return decoded
  } catch {
    throw new UnauthorizedError('Unauthorized: Invalid session token')
  }
}
