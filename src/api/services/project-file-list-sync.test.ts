import { describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  scanProjectDirectory,
  shouldSyncProjectFileList,
} from './project-file-list-sync'
import { ProjectType } from '@/lib/project-type'

function runGit(args: string[], cwd: string): { code: number; stderr: string } {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' })
  return {
    code: r.status ?? 1,
    stderr: typeof r.stderr === 'string' ? r.stderr : '',
  }
}

describe('shouldSyncProjectFileList', () => {
  it('is true for LOCAL/CODE with non-empty path', () => {
    expect(shouldSyncProjectFileList(ProjectType.LOCAL, '/tmp/x')).toBe(true)
    expect(shouldSyncProjectFileList(ProjectType.CODE, '/tmp/x')).toBe(true)
  })

  it('is false for other types or empty path', () => {
    expect(shouldSyncProjectFileList(ProjectType.DEFAULT, '/tmp/x')).toBe(false)
    expect(shouldSyncProjectFileList(ProjectType.LOCAL, '')).toBe(false)
    expect(shouldSyncProjectFileList(ProjectType.LOCAL, '   ')).toBe(false)
    expect(shouldSyncProjectFileList(ProjectType.LOCAL, null)).toBe(false)
  })
})

describe('scanProjectDirectory (git repo)', () => {
  it('uses git ls-files and respects .gitignore', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'aidx-pfl-git-'))
    const { code, stderr } = await runGit(['init'], root)
    expect(code, stderr).toBe(0)

    await writeFile(path.join(root, 'keep.ts'), 'x')
    await writeFile(path.join(root, 'skip.log'), 'x')
    await mkdir(path.join(root, 'node_modules'))
    await writeFile(path.join(root, 'node_modules', 'x.js'), 'x')
    await writeFile(
      path.join(root, '.gitignore'),
      '*.log\nnode_modules/\n'
    )

    const result = await scanProjectDirectory(root)

    expect(result.error).toBeUndefined()
    expect(result.paths).toContain('keep.ts')
    expect(result.paths).not.toContain('skip.log')
    expect(result.paths.some((p) => p.includes('node_modules'))).toBe(false)
    for (const p of result.paths) {
      expect(path.isAbsolute(p)).toBe(false)
      expect(p).not.toMatch(/^\//)
    }
  })
})

describe('scanProjectDirectory (no git)', () => {
  it('falls back to root .gitignore walk', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'aidx-pfl-fb-'))
    await writeFile(path.join(root, 'a.txt'), 'a')
    await writeFile(path.join(root, 'b.log'), 'b')
    await mkdir(path.join(root, 'src'))
    await writeFile(path.join(root, 'src', 'c.ts'), 'c')
    await writeFile(path.join(root, '.gitignore'), '*.log\n')

    const result = await scanProjectDirectory(root)

    expect(result.error).toBeUndefined()
    expect(result.paths).toContain('a.txt')
    expect(result.paths).toContain('src/c.ts')
    expect(result.paths).not.toContain('b.log')
    for (const p of result.paths) {
      expect(path.isAbsolute(p)).toBe(false)
    }
  })

  it('returns error for missing path', async () => {
    const result = await scanProjectDirectory(
      path.join(os.tmpdir(), 'aidx-missing-xyz-404')
    )
    expect(result.paths).toEqual([])
    expect(result.error).toBeDefined()
  })
})
