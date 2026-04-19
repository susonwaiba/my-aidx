import { prisma } from '@/api/lib/prisma'

export async function getChatMessages({
  chatId,
  projectId,
}: {
  chatId: string
  projectId?: string
}) {
  const where = {
    chatId,
    projectId: projectId ?? null,
    deletedAt: null,
  }
  const items = await prisma.message.findMany({
    where,
    include: {
      MessageTool: true,
    },
    orderBy: {
      createdAt: 'asc',
    },
  })
  const rowCount = await prisma.message.count({
    where,
  })
  return {
    items,
    rowCount,
  }
}
