import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, it, expect, afterEach } from 'vitest'
import { getWriteTool } from '@/llm/tools/write-tool'

describe('getWriteTool', () => {
  let projectDir: string | undefined

  afterEach(async () => {
    if (projectDir !== undefined) {
      await rm(projectDir, { recursive: true, force: true })
    }
  })

  it('creates nested directories and a new file', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })
    const relativePath = 'deep/nested/file.txt'
    const content = 'hello'

    const out = await tool.invoke({ relativePath, content })

    expect(out).toContain('Successfully created')
    const text = await readFile(join(projectDir, relativePath), 'utf8')
    expect(text).toBe(content)
  })

  it('refuses to overwrite an existing file', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })
    const relativePath = 'x.txt'
    await writeFile(join(projectDir, relativePath), 'first', 'utf8')

    await expect(
      tool.invoke({ relativePath, content: 'second' })
    ).rejects.toThrow(/already exists/)
  })
})
