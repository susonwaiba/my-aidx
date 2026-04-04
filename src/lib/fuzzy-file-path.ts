/**
 * Fuzzy path ranking: query matches as a case-insensitive subsequence so users can
 * skip characters (e.g. `ctn` → `components/chat-input.tsx`).
 */

const SCORE_BASE = 100
const SCORE_CONSECUTIVE = 50
const SCORE_SEGMENT_BOUNDARY = 40
const GAP_PENALTY_PER_CHAR = 3
const GAP_PENALTY_MAX = 30
const LENGTH_TIE_BREAK_SCALE = 0.01

export type FuzzyPathRank = {
  path: string
  score: number
  /** Character indices in `path` that matched the query (for highlighting). */
  matchIndices: number[]
}

function boundaryBonus(path: string, index: number): number {
  if (index === 0) {
    return SCORE_SEGMENT_BOUNDARY
  }
  const prev = path[index - 1]
  if (prev === '/' || prev === '_' || prev === '-') {
    return SCORE_SEGMENT_BOUNDARY
  }
  return 0
}

function gapPenalty(prevMatch: number, index: number): number {
  if (prevMatch < 0) {
    return 0
  }
  return Math.min(GAP_PENALTY_MAX, (index - prevMatch - 1) * GAP_PENALTY_PER_CHAR)
}

/**
 * Returns a rank when `query` matches `path` as a subsequence; otherwise `null`.
 * For each query character, picks the remaining path index with the best local score
 * so matches favor segment boundaries over accidental letters (e.g. `src`).
 */
export function rankPathByFuzzyQuery(path: string, query: string): FuzzyPathRank | null {
  const ql = query.trim().toLowerCase()
  if (!ql) {
    return { path, score: 0, matchIndices: [] }
  }

  const lower = path.toLowerCase()
  let score = 0
  let prevMatch = -1
  const matchIndices: number[] = []

  for (let qi = 0; qi < ql.length; qi++) {
    const ch = ql[qi]!
    let bestPi = -1
    let bestPart = -Infinity
    for (let pi = prevMatch + 1; pi < path.length; pi++) {
      if (lower[pi] !== ch) {
        continue
      }
      const consecutive = prevMatch === pi - 1 ? SCORE_CONSECUTIVE : 0
      const part =
        SCORE_BASE + consecutive + boundaryBonus(path, pi) - gapPenalty(prevMatch, pi)
      if (part > bestPart || (part === bestPart && bestPi >= 0 && pi < bestPi)) {
        bestPart = part
        bestPi = pi
      }
    }
    if (bestPi < 0) {
      return null
    }
    matchIndices.push(bestPi)
    score += bestPart
    prevMatch = bestPi
  }

  score -= path.length * LENGTH_TIE_BREAK_SCALE
  return { path, score, matchIndices }
}

/**
 * Drops project-relative paths whose first character is `.` unless the @-mention
 * query (trimmed) starts with `.`, so dotfiles do not crowd suggestions for `@src`
 * but appear for `@.env`.
 */
export function filterAtQueryVisiblePaths(
  paths: readonly string[],
  query: string
): string[] {
  const q = query.trim()
  if (q.startsWith('.')) {
    return [...paths]
  }
  return paths.filter((p) => !p.startsWith('.'))
}

/**
 * Ranks paths by fuzzy subsequence match; best matches first. Empty query preserves input order (trimmed to maxItems).
 */
export function rankProjectPaths(
  paths: readonly string[],
  query: string,
  maxItems: number
): FuzzyPathRank[] {
  const q = query.trim()
  if (!q) {
    return paths.slice(0, maxItems).map((path) => ({ path, score: 0, matchIndices: [] }))
  }

  const ranked: FuzzyPathRank[] = []
  for (const path of paths) {
    const rank = rankPathByFuzzyQuery(path, q)
    if (rank) {
      ranked.push(rank)
    }
  }

  ranked.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score
    }
    if (a.path.length !== b.path.length) {
      return a.path.length - b.path.length
    }
    return a.path.localeCompare(b.path)
  })

  return ranked.slice(0, maxItems)
}

/** Merge sorted match indices into inclusive [start, end] ranges for rendering. */
export function matchIndicesToRanges(
  indices: readonly number[]
): Array<{ start: number; end: number }> {
  if (indices.length === 0) {
    return []
  }
  const sorted = [...indices].sort((x, y) => x - y)
  const ranges: Array<{ start: number; end: number }> = []
  let start = sorted[0]!
  let end = sorted[0]!
  for (let i = 1; i < sorted.length; i++) {
    const n = sorted[i]!
    if (n === end + 1) {
      end = n
    } else {
      ranges.push({ start, end })
      start = n
      end = n
    }
  }
  ranges.push({ start, end })
  return ranges
}
