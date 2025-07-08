import { db } from '@/api/lib/db'
import { loginFormSchema, LoginFormSchema } from '@/lib/zod/auth-schema'
import { BunRequest } from 'bun'
import bcrypt from 'bcryptjs'
import { BadRequestError } from '@/lib/errors'
import { env } from '@/env'
import { generateAccessToken, TOKEN_EXPIRES_IN } from '@/api/lib/auth'

export const loginRoute = {
  async POST(req: BunRequest) {
    const payload = await req.json()
    const data: LoginFormSchema = loginFormSchema.parse(payload)

    const user = await db.user.findUnique({
      where: {
        email: data.email,
      },
    })
    if (!user?.passwordHash) {
      throw new BadRequestError('Invalid credentials')
    }
    const check = await bcrypt.compare(data.password, user.passwordHash)
    if (!check) {
      throw new BadRequestError('Invalid credentials')
    }

    const token = generateAccessToken(user)

    const cookieKey = `${env.APP_KEY}_session_token`
    const cookies = req.cookies
    cookies.set(cookieKey, token, {
      maxAge: TOKEN_EXPIRES_IN,
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      path: '/',
    })

    // Add a theme preference cookie
    // cookies.set('theme', 'dark')

    const res = {
      token,
      message: 'Login successful',
    }
    // Modified cookies from the request are automatically applied to the response
    return Response.json(res)
  },
}
