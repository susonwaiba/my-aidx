import type { Chat } from '@generated/prisma'
import { describe, expect, it } from 'vitest'
import type { ChatSidebarSnapshot } from '@/types/chat-sidebar'
import {
  filterExtraPageAppend,
  mergeSnapshotWithExtras,
  prependChatToSidebarSnapshot,
  pruneExtrasForSnapshot,
} from '@/lib/chat-sidebar-utils'

function c(id: string): Chat {
  return { id } as Chat
}

function chatRow(
  id: string,
  projectId: string | null,
  updatedAt: Date
): Chat {
  return { id, projectId, updatedAt } as Chat
}

function snapshot(overrides: Partial<ChatSidebarSnapshot>): ChatSidebarSnapshot {
  return {
    projects: [],
    sectionOrder: [],
    chatsByProjectId: {},
    noProjectChats: { items: [], rowCount: 0 },
    uiPageSize: 3,
    fetchLimit: 3,
    totalChatCount: 0,
    ...overrides,
  }
}

describe('mergeSnapshotWithExtras', () => {
  it('dedupes extras that also appear in the snapshot (snapshot wins)', () => {
    const merged = mergeSnapshotWithExtras([c('a'), c('b')], [c('b'), c('c')])
    expect(merged.map((x) => x.id)).toEqual(['a', 'b', 'c'])
  })

  it('returns a copy when extras is empty', () => {
    const snap = [c('a')]
    const merged = mergeSnapshotWithExtras(snap, [])
    expect(merged).toEqual(snap)
    expect(merged).not.toBe(snap)
  })

  it('dedupes repeated ids within extras', () => {
    const merged = mergeSnapshotWithExtras([c('a')], [c('b'), c('b'), c('c')])
    expect(merged.map((x) => x.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('pruneExtrasForSnapshot', () => {
  it('removes extras rows whose id is in the snapshot bucket', () => {
    const snap = snapshot({
      projects: [{ id: 'p1', name: 'P', updatedAt: new Date() }],
      chatsByProjectId: {
        p1: { items: [c('top')], rowCount: 5 },
      },
    })
    const extras = {
      byProjectId: { p1: [c('top'), c('page2')] },
      noProject: [],
    }
    const pruned = pruneExtrasForSnapshot(snap, extras)
    expect(pruned.byProjectId.p1?.map((x) => x.id)).toEqual(['page2'])
  })

  it('drops extras for projects no longer on the snapshot project list', () => {
    const snap = snapshot({
      projects: [],
      chatsByProjectId: {},
    })
    const extras = {
      byProjectId: { gone: [c('x')] },
      noProject: [c('y')],
    }
    const pruned = pruneExtrasForSnapshot(snap, extras)
    expect(pruned.byProjectId).toEqual({})
    expect(pruned.noProject.map((x) => x.id)).toEqual(['y'])
  })

  it('filters no-project extras against snapshot noProjectChats items', () => {
    const snap = snapshot({
      noProjectChats: { items: [c('recent')], rowCount: 3 },
    })
    const extras = {
      byProjectId: {},
      noProject: [c('recent'), c('older')],
    }
    const pruned = pruneExtrasForSnapshot(snap, extras)
    expect(pruned.noProject.map((x) => x.id)).toEqual(['older'])
  })
})

describe('filterExtraPageAppend', () => {
  it('drops page rows already in the snapshot bucket', () => {
    const snap = snapshot({
      projects: [{ id: 'p1', name: 'P', updatedAt: new Date() }],
      chatsByProjectId: {
        p1: { items: [c('newest'), c('mid'), c('old')], rowCount: 20 },
      },
    })
    const page = [c('old'), c('next'), c('next2')]
    const out = filterExtraPageAppend(snap, 'p1', [], page)
    expect(out.map((x) => x.id)).toEqual(['next', 'next2'])
  })

  it('drops page rows already in current extras', () => {
    const snap = snapshot({
      projects: [{ id: 'p1', name: 'P', updatedAt: new Date() }],
      chatsByProjectId: { p1: { items: [c('a')], rowCount: 10 } },
    })
    const out = filterExtraPageAppend(snap, 'p1', [c('b')], [c('b'), c('c')])
    expect(out.map((x) => x.id)).toEqual(['c'])
  })
})

describe('prependChatToSidebarSnapshot', () => {
  it('prepends a new chat to the project bucket and bumps counts', () => {
    const t0 = new Date('2026-01-01T00:00:00Z')
    const t1 = new Date('2026-01-02T00:00:00Z')
    const snap = snapshot({
      projects: [{ id: 'p1', name: 'P', updatedAt: t0 }],
      sectionOrder: [
        {
          kind: 'project',
          projectId: 'p1',
          lastActivityAt: t0.toISOString(),
        },
        {
          kind: 'no-project',
          lastActivityAt: new Date(0).toISOString(),
        },
      ],
      chatsByProjectId: {
        p1: {
          items: [c('a'), c('b'), c('c')],
          rowCount: 10,
        },
      },
      totalChatCount: 10,
      fetchLimit: 3,
    })
    const next = chatRow('new', 'p1', t1)
    const out = prependChatToSidebarSnapshot(snap, next)
    expect(out).not.toBeNull()
    expect(out!.chatsByProjectId.p1?.items.map((x) => x.id)).toEqual([
      'new',
      'a',
      'b',
    ])
    expect(out!.chatsByProjectId.p1?.rowCount).toBe(11)
    expect(out!.totalChatCount).toBe(11)
  })

  it('returns null when the project bucket is missing', () => {
    const snap = snapshot({
      chatsByProjectId: {},
      fetchLimit: 3,
    })
    const next = chatRow('x', 'missing', new Date())
    expect(prependChatToSidebarSnapshot(snap, next)).toBeNull()
  })
})
