import { describe, expect, it } from 'vitest'
import {
  filterAtQueryVisiblePaths,
  matchIndicesToRanges,
  rankPathByFuzzyQuery,
  rankProjectPaths,
} from '@/lib/fuzzy-file-path'

describe('rankPathByFuzzyQuery', () => {
  it('matches subsequence with gaps', () => {
    const r = rankPathByFuzzyQuery('src/components/chat-input.tsx', 'ctn')
    expect(r).not.toBeNull()
    expect(r!.path).toBe('src/components/chat-input.tsx')
    // Prefers `c` after `/` in `components`, then `t` / `n` along the path
    expect(r!.matchIndices).toEqual([4, 12, 21])
  })

  it('returns null when query is not a subsequence', () => {
    expect(rankPathByFuzzyQuery('ab', 'ba')).toBeNull()
  })

  it('empty query returns zero score and no indices', () => {
    const r = rankPathByFuzzyQuery('foo/bar', '  ')
    expect(r).not.toBeNull()
    expect(r!.score).toBe(0)
    expect(r!.matchIndices).toEqual([])
  })
})

describe('rankProjectPaths', () => {
  it('ranks shorter filenames and strong boundary matches highly', () => {
    const paths = ['zzzz/util.ts', 'src/utils/helper.ts', 'utils.ts']
    const ranked = rankProjectPaths(paths, 'ut', 10)
    expect(ranked[0]!.path).toBe('utils.ts')
    expect(new Set(ranked.map((x) => x.path))).toEqual(new Set(paths))
  })

  it('respects maxItems', () => {
    const paths = ['a', 'b', 'c']
    expect(rankProjectPaths(paths, '', 2)).toHaveLength(2)
  })
})

describe('filterAtQueryVisiblePaths', () => {
  it('hides dot-leading paths until query starts with dot', () => {
    const paths = ['src/a.ts', '.env', '.gitignore']
    expect(filterAtQueryVisiblePaths(paths, '')).toEqual(['src/a.ts'])
    expect(filterAtQueryVisiblePaths(paths, 'a')).toEqual(['src/a.ts'])
    expect(filterAtQueryVisiblePaths(paths, '.e')).toEqual(paths)
    expect(filterAtQueryVisiblePaths(paths, '.env')).toEqual(paths)
  })

  it('trims query when deciding', () => {
    const paths = ['.npmrc', 'npm.ts']
    expect(filterAtQueryVisiblePaths(paths, '  .n')).toEqual(paths)
  })
})

describe('matchIndicesToRanges', () => {
  it('merges consecutive indices', () => {
    expect(matchIndicesToRanges([1, 2, 3, 7])).toEqual([
      { start: 1, end: 3 },
      { start: 7, end: 7 },
    ])
  })

  it('handles unsorted input', () => {
    expect(matchIndicesToRanges([3, 1, 2])).toEqual([{ start: 1, end: 3 }])
  })
})
