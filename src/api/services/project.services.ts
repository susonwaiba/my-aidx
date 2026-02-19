import { db } from '@/api/lib/db'

export async function getProject({ id }: { id: string }) {
  const where = {
    id,
    deletedAt: null,
  }
  const item = await db.project.findFirst({
    where,
  })
  return item
}
