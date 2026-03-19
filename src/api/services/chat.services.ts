import { db } from '@/api/lib/db'

export interface GetChatsProps {
  projectId?: string
}

export async function getChats(props: GetChatsProps) {
  const where = {
    projectId: props.projectId ?? null,
    deletedAt: null,
  }
  const items = await db.chat.findMany({
    where,
    orderBy: {
      createdAt: 'desc',
    },
  })
  const rowCount = await db.chat.count({
    where,
  })
  return {
    items,
    rowCount,
  }
}

export async function getRecentChats(props: GetChatsProps) {
  return await getChats(props)
}

export interface GetChatProps {
  id: string
}

export async function getChat(props: GetChatProps) {
  const where = {
    id: props.id,
    deletedAt: null,
  }
  const item = await db.chat.findFirst({
    where,
  })
  return item
}
