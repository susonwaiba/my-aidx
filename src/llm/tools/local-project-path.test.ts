import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, it, expect, afterEach } from 'vitest'
import {
  assertPathInsideProject,
  resolveSearchRoot,
} from '@/llm/tools/local-project-path'

describe('local-project-path', () => {
  let projectDir: string | undefined

  afterEach(async () => {
    if (projectDir !== undefined) {
      await rm(projectDir, { recursive: true, force: true })
      projectDir = undefined
    }
  })

  it('resolveSearchRoot accepts a subdirectory', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'proj-path-'))
    await mkdir(join(projectDir, 'src'), { recursive: true })

    const root = resolveSearchRoot(projectDir, 'src')
    expect(root).toBe(join(projectDir, 'src'))
  })

  it('resolveSearchRoot rejects paths that escape the project', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'proj-path-'))
    await mkdir(join(projectDir, 'src'), { recursive: true })

    expect(() => resolveSearchRoot(projectDir, '..')).toThrow(
      /escapes project root/
    )
  })

  it('assertPathInsideProject rejects paths outside the project', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'proj-path-'))
    const outside = join(projectDir, '..', 'other-root')
    await mkdir(outside, { recursive: true })
    const evil = join(outside, 'secret.txt')
    await writeFile(evil, 'x', 'utf8')

    expect(() => assertPathInsideProject(projectDir, evil)).toThrow(
      /escapes project root/
    )
  })
})
