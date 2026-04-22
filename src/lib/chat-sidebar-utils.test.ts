import type { Chat } from '@prisma/client'
import { describe, expect, it } from 'vitest'
import type { SidebarData } from '@/types/chat-sidebar'
import {
  filterExtraPageAppend,
  mergeSidebarDataWithExtras,
  prependChatToSidebarData,
  pruneExtrasForSidebarData,
} from '@/lib/chat-sidebar-utils'

function c(id: string): Chat {
  return { id } as Chat
}

function chatRow(id: string, projectId: string | null, updatedAt: Date): Chat {
  return { id, projectId, updatedAt } as Chat
}

function sidebarData(overrides: Partial<SidebarData>): SidebarData {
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

describe('mergeSidebarDataWithExtras', () => {
  it('dedupes extras that also appear in the sidebar data (sidebar wins)', () => {
    const merged = mergeSidebarDataWithExtras(
      [c('a'), c('b')],
      [c('b'), c('c')]
    )
    expect(merged.map((x) => x.id)).toEqual(['a', 'b', 'c'])
  })

  it('returns a copy when extras is empty', () => {
    const data = [c('a')]
    const merged = mergeSidebarDataWithExtras(data, [])
    expect(merged).toEqual(data)
    expect(merged).not.toBe(data)
  })

  it('dedupes repeated ids within extras', () => {
    const merged = mergeSidebarDataWithExtras(
      [c('a')],
      [c('b'), c('b'), c('c')]
    )
    expect(merged.map((x) => x.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('pruneExtrasForSidebarData', () => {
  it('removes extras rows whose id is in the sidebar data bucket', () => {
    const data = sidebarData({
      projects: [{ id: 'p1', name: 'P', updatedAt: new Date() }],
      chatsByProjectId: {
        p1: { items: [c('top')], rowCount: 5 },
      },
    })
    const extras = {
      byProjectId: { p1: [c('top'), c('page2')] },
      noProject: [],
    }
    const pruned = pruneExtrasForSidebarData(data, extras)
    expect(pruned.byProjectId.p1?.map((x) => x.id)).toEqual(['page2'])
  })

  it('drops extras for projects no longer on the sidebar data project list', () => {
    const data = sidebarData({
      projects: [],
      chatsByProjectId: {},
    })
    const extras = {
      byProjectId: { gone: [c('x')] },
      noProject: [c('y')],
    }
    const pruned = pruneExtrasForSidebarData(data, extras)
    expect(pruned.byProjectId).toEqual({})
    expect(pruned.noProject.map((x) => x.id)).toEqual(['y'])
  })

  it('filters no-project extras against sidebar data noProjectChats items', () => {
    const data = sidebarData({
      noProjectChats: { items: [c('recent')], rowCount: 3 },
    })
    const extras = {
      byProjectId: {},
      noProject: [c('recent'), c('older')],
    }
    const pruned = pruneExtrasForSidebarData(data, extras)
    expect(pruned.noProject.map((x) => x.id)).toEqual(['older'])
  })
})

describe('filterExtraPageAppend', () => {
  it('drops page rows already in the sidebar data bucket', () => {
    const data = sidebarData({
      projects: [{ id: 'p1', name: 'P', updatedAt: new Date() }],
      chatsByProjectId: {
        p1: { items: [c('newest'), c('mid'), c('old')], rowCount: 20 },
      },
    })
    const page = [c('old'), c('next'), c('next2')]
    const out = filterExtraPageAppend(data, 'p1', [], page)
    expect(out.map((x) => x.id)).toEqual(['next', 'next2'])
  })

  it('drops page rows already in current extras', () => {
    const data = sidebarData({
      projects: [{ id: 'p1', name: 'P', updatedAt: new Date() }],
      chatsByProjectId: { p1: { items: [c('a')], rowCount: 10 } },
    })
    const out = filterExtraPageAppend(data, 'p1', [c('b')], [c('b'), c('c')])
    expect(out.map((x) => x.id)).toEqual(['c'])
  })
})

describe('prependChatToSidebarData', () => {
  it('prepends a new chat to the project bucket and bumps counts', () => {
    const t0 = new Date('2026-01-01T00:00:00Z')
    const t1 = new Date('2026-01-02T00:00:00Z')
    const data = sidebarData({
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
    const out = prependChatToSidebarData(data, next)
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
    const data = sidebarData({
      chatsByProjectId: {},
      fetchLimit: 3,
    })
    const next = chatRow('x', 'missing', new Date())
    expect(prependChatToSidebarData(data, next)).toBeNull()
  })
})

