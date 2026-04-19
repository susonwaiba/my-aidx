import { prisma } from '@/api/lib/prisma'
import type { ProjectFileListPayload } from '@/lib/project-file-list'
import {
  scanProjectDirectory,
  shouldSyncProjectFileList,
} from '@/api/services/project-file-list-sync'

export async function getProject({ id }: { id: string }) {
  const where = {
    id,
    deletedAt: null,
  }
  const item = await prisma.project.findFirst({
    where,
  })
  return item
}

const fileListSyncInFlightByProjectId = new Map<string, Promise<void>>()

async function runProjectFileListSyncForUser({
  projectId,
  userId,
  onSynced,
}: {
  projectId: string
  userId: string
  onSynced?: (data: {
    projectId: string
    fileList: ProjectFileListPayload
  }) => void
}): Promise<void> {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId, deletedAt: null },
    select: { id: true, type: true, projectPath: true },
  })
  if (
    !project ||
    !shouldSyncProjectFileList(project.type, project.projectPath) ||
    !project.projectPath
  ) {
    return
  }

  const fileList = await scanProjectDirectory(project.projectPath)
  await prisma.project.update({
    where: { id: project.id },
    data: { fileList },
  })
  onSynced?.({ projectId, fileList })
}

/**
 * Queues a file-list refresh after fetch work has finished (DB read + outbound sends).
 * If a sync is already running for this `projectId`, does nothing so refreshes do not pile up.
 */
export function scheduleProjectFileListSyncAfterFetch({
  projectId,
  userId,
  onSynced,
}: {
  projectId: string
  userId: string | undefined
  onSynced?: (data: {
    projectId: string
    fileList: ProjectFileListPayload
  }) => void
}): void {
  if (!userId) {
    return
  }
  if (fileListSyncInFlightByProjectId.has(projectId)) {
    return
  }

  const work = runProjectFileListSyncForUser({
    projectId,
    userId,
    onSynced,
  }).finally(() => {
    if (fileListSyncInFlightByProjectId.get(projectId) === work) {
      fileListSyncInFlightByProjectId.delete(projectId)
    }
  })

  fileListSyncInFlightByProjectId.set(projectId, work)
  void work.catch((err) => {
    console.error('[scheduleProjectFileListSyncAfterFetch]', err)
  })
}
