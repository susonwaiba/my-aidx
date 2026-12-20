import { prisma } from '@/api/lib/prisma'
import { syncModel } from '@/llm/services/sync-model'
import { Prisma } from '@prisma/client'
import bcrypt from 'bcryptjs'

async function execute() {
  console.log('Info: seeding database')
  await seedUsers()
  await seedCodeHarnessConfigs()
  await syncModel()
}

async function seedCodeHarnessConfigs() {
  console.log('Info: seeding code harness configs')
  const harnesses = [
    { name: 'claude', label: 'Claude', description: 'Anthropic Claude code for coding' },
    { name: 'codex', label: 'Codex', description: 'OpenAI Codex for coding' },
    { name: 'gemini', label: 'Gemini', description: 'Google Gemini cli for coding' },
    { name: 'opencode', label: 'OpenCode', description: 'OpenCode for coding' },
    { name: 'cursor_agent', label: 'Agent', description: 'Cursor agent cli for coding' },
  ]
  for (const harness of harnesses) {
    const alreadyExists = await prisma.codeHarnessConfig.findFirst({
      where: { name: harness.name },
    })
    if (alreadyExists) {
      console.log(`Error: code harness ${harness.name} already exists, skipping...`)
      continue
    }
    await prisma.codeHarnessConfig.create({
      data: { ...harness, enabled: true },
    })
    console.log(`Info: created code harness ${harness.name}`)
  }
  console.log('Info: done seeding code harness configs')
}

async function seedUsers() {
  console.log('Info: seeding users')
  const user1PasswordHash = await bcrypt.hash('admin@123', 10)
  const userList: Prisma.UserUncheckedCreateInput[] = [
    {
      firstName: 'Admin',
      lastName: 'User',
      email: 'admin@example.com',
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
