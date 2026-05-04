import { prisma } from '@/api/lib/prisma'
import { syncModel } from '@/llm/services/sync-model'
import { Prisma } from '@prisma/client'
import bcrypt from 'bcryptjs'

async function execute() {
  console.log('Info: seeding database')
  await seedUsers()
  await syncModel()
}

async function seedUsers() {
  console.log('Info: seeding users')
  const user1PasswordHash = await bcrypt.hash('suson@123', 10)
  const userList: Prisma.UserUncheckedCreateInput[] = [
    {
      firstName: 'Suson',
      lastName: 'Waiba',
      email: 'susonwaiba@gmail.com',
      passwordHash: user1PasswordHash,
      roles: ['ADMIN'],
    },
  ]
  for (const user of userList) {
    const alreadyExists = await prisma.user.findFirst({
      where: {
        email: user.email,
      },
    })
    if (alreadyExists) {
      console.log(`Error: user ${user.email} already exists, skipping...`)
      continue
    }
    const created = await prisma.user.create({
      data: user,
    })
    console.log(`Info: created user ${created.email}`)
  }
  console.log('Info: done seeding users')
}

execute()
  .then(() => {
    console.log('Info: done')
    process.exit(0)
  })
  .catch((error) => {
    console.log('Error: final ->', error)
    process.exit(1)
  })
