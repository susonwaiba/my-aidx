import { BunRequest } from 'bun'
import { prisma } from '@/api/lib/prisma'
import { profileFormSchema } from '@/lib/zod/profile-schema'
import { getCurrentUser } from '@/api/lib/auth'

export const profileRoute = {
  async GET(req: BunRequest) {
    const currentUser = await getCurrentUser(req)
    return Response.json(currentUser)
  },
  async PUT(req: BunRequest) {
    const currentUser = await getCurrentUser(req)
    const body = await req.json()
    const validatedBody = profileFormSchema.parse(body)
    const user = await prisma.user.update({
      where: { id: currentUser.id },
      data: validatedBody,
    })
    const res = {
      user,
      message: 'success',
    }
    return Response.json(res)
  },
}
