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
    const dir = await mkdtemp(join(tmpdir(), 'proj-path-'))
    projectDir = dir
    await mkdir(join(dir, 'src'), { recursive: true })

    expect(() => resolveSearchRoot(dir, '..')).toThrow(/escapes project root/)
  })

  it('assertPathInsideProject rejects paths outside the project', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'proj-path-'))
    projectDir = dir
    const outside = join(dir, '..', 'other-root')
    await mkdir(outside, { recursive: true })
    const evil = join(outside, 'secret.txt')
    await writeFile(evil, 'x', 'utf8')

    expect(() => assertPathInsideProject(dir, evil)).toThrow(
      /escapes project root/
    )
  })
})
