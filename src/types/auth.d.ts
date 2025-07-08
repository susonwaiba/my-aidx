import { User } from '@generated/prisma'

export interface AuthUser extends Omit<User, 'passwordHash'> {
  sub: string
  passwordHash: undefined
}
