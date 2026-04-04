import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  scanProjectDirectory: vi.fn(),
  shouldSyncProjectFileList: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
}))

vi.mock('@/api/services/project-file-list-sync', () => ({
  scanProjectDirectory: mocks.scanProjectDirectory,
  shouldSyncProjectFileList: mocks.shouldSyncProjectFileList,
}))

vi.mock('@/api/lib/db', () => ({
  db: {
    project: {
      findFirst: mocks.findFirst,
      update: mocks.update,
    },
  },
}))

import { scheduleProjectFileListSyncAfterFetch } from './project.services'

describe('scheduleProjectFileListSyncAfterFetch', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.findFirst.mockResolvedValue({
      id: 'p1',
      type: 'LOCAL',
      projectPath: '/tmp/proj',
    })
    mocks.update.mockResolvedValue({})
    mocks.shouldSyncProjectFileList.mockReturnValue(true)
  })

  it('skips starting a second sync for the same project while one is in flight', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => {
      release = r
    })
    mocks.scanProjectDirectory.mockImplementation(() =>
      gate.then(() => ({ syncedAt: 't', paths: ['a'] }))
    )

    scheduleProjectFileListSyncAfterFetch({ projectId: 'p1', userId: 'u1' })
    scheduleProjectFileListSyncAfterFetch({ projectId: 'p1', userId: 'u1' })

    await vi.waitFor(() =>
      expect(mocks.scanProjectDirectory).toHaveBeenCalledTimes(1)
    )

    release()
    await gate
    await vi.waitFor(() => expect(mocks.update).toHaveBeenCalled())
    await Promise.resolve()

    scheduleProjectFileListSyncAfterFetch({ projectId: 'p1', userId: 'u1' })
    await vi.waitFor(() =>
      expect(mocks.scanProjectDirectory).toHaveBeenCalledTimes(2)
    )
  })

  it('allows concurrent syncs for different projects', async () => {
    mocks.scanProjectDirectory.mockResolvedValue({ syncedAt: 't', paths: [] })

    mocks.findFirst.mockImplementation(({ where }: { where: { id: string } }) =>
      Promise.resolve({
        id: where.id,
        type: 'LOCAL',
        projectPath: `/tmp/${where.id}`,
      })
    )

    scheduleProjectFileListSyncAfterFetch({ projectId: 'p1', userId: 'u1' })
    scheduleProjectFileListSyncAfterFetch({ projectId: 'p2', userId: 'u1' })

    await vi.waitFor(() =>
      expect(mocks.scanProjectDirectory).toHaveBeenCalledTimes(2)
    )
  })

  it('no-ops without userId', () => {
    scheduleProjectFileListSyncAfterFetch({ projectId: 'p1', userId: undefined })
    expect(mocks.findFirst).not.toHaveBeenCalled()
  })
})
