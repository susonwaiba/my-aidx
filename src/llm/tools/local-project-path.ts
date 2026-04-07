import { join, relative, resolve } from 'node:path'

export const SKIPPED_PATH_SEGMENTS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.next',
  'coverage',
])

/**
 * Resolves a path under the project and throws if it escapes the project root.
 */
export function resolveSearchRoot(
  projectPath: string,
  relativeRoot: string | undefined
): string {
  const trimmed = relativeRoot?.replace(/^[/\\]+/, '').trim() ?? ''
  const root = trimmed ? join(projectPath, trimmed) : projectPath
  const resolvedRoot = resolve(root)
  assertPathInsideProject(projectPath, resolvedRoot)
  return resolvedRoot
}

export function assertPathInsideProject(
  projectPath: string,
  fullPath: string
): void {
  const proj = resolve(projectPath)
  const full = resolve(fullPath)
  const rel = relative(proj, full)
  if (rel.startsWith('..') || rel === '..') {
    throw new Error('Path escapes project root')
  }
}

export function shouldSkipRelativePath(pathFromProjectRoot: string): boolean {
  const norm = pathFromProjectRoot.replace(/\\/g, '/')
  const segments = norm.split('/')
  return segments.some((s) => SKIPPED_PATH_SEGMENTS.has(s))
}

export function toProjectRelativePath(
  projectPath: string,
  absoluteFilePath: string
): string {
  return relative(projectPath, absoluteFilePath).replace(/\\/g, '/')
}
