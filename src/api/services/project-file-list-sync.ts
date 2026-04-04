import type { ProjectFileListPayload } from '@/lib/project-file-list'
import { ProjectType } from '@/lib/project-type'
import ignore from 'ignore'
import { spawn } from 'node:child_process'
import { readFile, readdir, realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import { text } from 'node:stream/consumers'

const MAX_DEPTH = 32
const MAX_FILE_PATHS = 20_000

const GIT_LS_FILES_ARGS = [
  '-c',
  'core.quotepath=false',
  'ls-files',
  '-z',
  '--cached',
  '--others',
  '--exclude-standard',
] as const

function normalizeRelativePath(rel: string): string {
  return rel.split(path.sep).join('/')
}

function truncatePaths(
  paths: string[],
  syncedAt: string
): ProjectFileListPayload {
  const sorted = [...paths].sort((a, b) => a.localeCompare(b))
  if (sorted.length <= MAX_FILE_PATHS) {
    return { syncedAt, paths: sorted }
  }
  return {
    syncedAt,
    paths: sorted.slice(0, MAX_FILE_PATHS),
    error: `File list truncated at ${MAX_FILE_PATHS} paths`,
  }
}

async function tryGitLsFiles(absRoot: string): Promise<string[] | null> {
  const child = spawn('git', [...GIT_LS_FILES_ARGS], {
    cwd: absRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  const stdoutP = child.stdout ? text(child.stdout) : Promise.resolve('')
  const exitCode = await new Promise<number>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code, signal) => {
      resolve(code ?? (signal ? 1 : 0))
    })
  })

  const raw = await stdoutP
  if (exitCode !== 0) {
    return null
  }

  const paths = raw
    .split('\0')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((line) => normalizeRelativePath(line))
    .filter((p) => !path.isAbsolute(p))
  return paths
}

async function buildFallbackIgnore(absRoot: string) {
  const ig = ignore()
  try {
    const content = await readFile(path.join(absRoot, '.gitignore'), 'utf8')
    ig.add(content)
  } catch {
    // no root .gitignore
  }
  return ig
}

async function walkWithGitignore(
  absRoot: string,
  absCurrent: string,
  depth: number,
  ig: ReturnType<typeof ignore>,
  out: string[]
): Promise<void> {
  if (depth > MAX_DEPTH || out.length >= MAX_FILE_PATHS) {
    return
  }

  const entries = await readdir(absCurrent, { withFileTypes: true })
  for (const ent of entries) {
    if (out.length >= MAX_FILE_PATHS) {
      return
    }
    if (ent.name === '.' || ent.name === '..') {
      continue
    }
    if (ent.name === '.git') {
      continue
    }

    const absChild = path.join(absCurrent, ent.name)
    let realChild: string
    try {
      realChild = await realpath(absChild)
    } catch {
      continue
    }

    const rootWithSep = absRoot.endsWith(path.sep) ? absRoot : `${absRoot}${path.sep}`
    if (realChild !== absRoot && !realChild.startsWith(rootWithSep)) {
      continue
    }

    const relRaw = path.relative(absRoot, realChild)
    const rel = normalizeRelativePath(relRaw)
    if (
      rel.startsWith('../') ||
      rel === '..' ||
      path.isAbsolute(relRaw) ||
      rel === ''
    ) {
      continue
    }

    let st: Awaited<ReturnType<typeof stat>>
    try {
      st = await stat(absChild)
    } catch {
      continue
    }

    if (st.isDirectory()) {
      const asDir = rel.endsWith('/') ? rel : `${rel}/`
      if (ig.ignores(asDir) || ig.ignores(rel)) {
        continue
      }
      await walkWithGitignore(absRoot, absChild, depth + 1, ig, out)
    } else if (st.isFile()) {
      if (ig.ignores(rel)) {
        continue
      }
      out.push(rel)
    }
  }
}

async function scanViaGitignoreWalk(
  absRoot: string,
  syncedAt: string
): Promise<ProjectFileListPayload> {
  const ig = await buildFallbackIgnore(absRoot)
  const paths: string[] = []
  await walkWithGitignore(absRoot, absRoot, 0, ig, paths)
  return truncatePaths(paths, syncedAt)
}

/**
 * Lists files under `projectPath` as project-relative paths (forward slashes only).
 * Prefers `git ls-files` so ignores match Git; falls back to a walk + root `.gitignore`.
 */
export async function scanProjectDirectory(
  projectPath: string
): Promise<ProjectFileListPayload> {
  const syncedAt = new Date().toISOString()

  try {
    const realRoot = await realpath(path.resolve(projectPath))
    const st = await stat(realRoot)
    if (!st.isDirectory()) {
      return {
        syncedAt,
        paths: [],
        error: 'Project path is not a directory',
      }
    }

    const gitPaths = await tryGitLsFiles(realRoot)
    if (gitPaths !== null) {
      return truncatePaths(gitPaths, syncedAt)
    }

    return await scanViaGitignoreWalk(realRoot, syncedAt)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { syncedAt, paths: [], error: message }
  }
}

export function shouldSyncProjectFileList(
  type: string,
  projectPath: string | null | undefined
): boolean {
  const isLocalOrCode = type === ProjectType.LOCAL || type === ProjectType.CODE
  return (
    isLocalOrCode &&
    typeof projectPath === 'string' &&
    projectPath.trim().length > 0
  )
}
