import { prisma } from '@/api/lib/prisma'

/** Checks the live model catalog; models synced via /admin work immediately. */
export async function isRegisteredLlmModel(model: string): Promise<boolean> {
  const count = await prisma.model.count({
    where: {
      deletedAt: null,
      OR: [{ id: model }, { code: model }],
    },
  })
  return count > 0
}
