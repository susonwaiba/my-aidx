import { BunRequest } from 'bun'
import { db } from '@/api/lib/db'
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
    console.log('body -->', body)
    const validatedBody = profileFormSchema.parse(body)
    const user = await db.user.update({
      where: { id: currentUser.id },
      data: validatedBody,
    })
    console.log('user -->', user)
    const res = {
      user,
      message: 'success',
    }
    return Response.json(res)
  },
}
