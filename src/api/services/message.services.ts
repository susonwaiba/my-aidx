import { db } from '@/api/lib/db'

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
  const items = await db.message.findMany({
    where,
    include: {
      MessageTool: true,
    },
    orderBy: {
      createdAt: 'asc',
    },
  })
  const rowCount = await db.message.count({
    where,
  })
  return {
    items,
    rowCount,
  }
}
