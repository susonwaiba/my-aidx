import { User } from '@prisma/client'

export interface AuthUser extends Omit<User, 'passwordHash'> {
  sub: string
  passwordHash: undefined
}
