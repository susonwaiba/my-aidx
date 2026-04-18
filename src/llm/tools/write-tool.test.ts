import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, it, expect, afterEach } from 'vitest'
import { getWriteTool } from '@/llm/tools/write-tool'

describe('Write tool', () => {
  let projectDir: string | undefined

  afterEach(async () => {
    if (projectDir !== undefined) {
      await rm(projectDir, { recursive: true, force: true })
    }
  })

  it('mode:create creates a new file', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })
    const relativePath = 'deep/nested/file.txt'
    const content = 'hello'

    const out = await tool.invoke({ relativePath, content, mode: 'create' })

    expect(out).toContain('Successfully created')
    const text = await readFile(join(projectDir, relativePath), 'utf8')
    expect(text).toBe(content)
  })

  it('mode:create fails if file exists', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })
    const relativePath = 'x.txt'
    await writeFile(join(projectDir, relativePath), 'first', 'utf8')

    await expect(
      tool.invoke({ relativePath, content: 'second', mode: 'create' })
    ).rejects.toThrow(/already exists/)
  })

  it('mode:create creates nested directories', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })
    const relativePath = 'deep/nested/path/file.txt'
    const content = 'nested'

    const out = await tool.invoke({ relativePath, content, mode: 'create' })
    expect(out).toContain('Successfully created')
  })

  it('mode:replace overwrites existing file', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })
    const relativePath = 'x.txt'
    await writeFile(join(projectDir, relativePath), 'first', 'utf8')

    const out = await tool.invoke({
      relativePath,
      content: 'second',
      mode: 'replace',
    })

    expect(out).toContain('Successfully overwritten')
    const text = await readFile(join(projectDir, relativePath), 'utf8')
    expect(text).toBe('second')
  })

  it('mode:replace fails if file does not exist', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })

    await expect(
      tool.invoke({ relativePath: 'missing.txt', content: 'new', mode: 'replace' })
    ).rejects.toThrow(/does not exist/)
  })

  it('mode:find_replace replaces first occurrence', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })
    const relativePath = 'x.txt'
    await writeFile(join(projectDir, relativePath), 'hello world', 'utf8')

    const out = await tool.invoke({
      relativePath,
      oldText: 'world',
      content: 'universe',
      mode: 'find_replace',
    })

    expect(out).toContain('Successfully replaced')
    const text = await readFile(join(projectDir, relativePath), 'utf8')
    expect(text).toBe('hello universe')
  })

  it('mode:find_replace fails if text not found', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })
    const relativePath = 'x.txt'
    await writeFile(join(projectDir, relativePath), 'hello world', 'utf8')

    await expect(
      tool.invoke({
        relativePath,
        oldText: 'notfound',
        content: 'universe',
        mode: 'find_replace',
      })
    ).rejects.toThrow(/Could not find/)
  })

  it('mode:replace_lines replaces line range', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })
    const relativePath = 'x.txt'
    await writeFile(join(projectDir, relativePath), 'line1\nline2\nline3', 'utf8')

    const out = await tool.invoke({
      relativePath,
      oldLineStart: 2,
      oldLineEnd: 2,
      content: 'REPLACED',
      mode: 'replace_lines',
    })

    expect(out).toContain('Successfully replaced')
    const text = await readFile(join(projectDir, relativePath), 'utf8')
    expect(text).toBe('line1\nREPLACED\nline3')
  })

  it('mode:replace_lines validates oldText', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })
    const relativePath = 'x.txt'
    await writeFile(join(projectDir, relativePath), 'line1\nline2\nline3', 'utf8')

    await expect(
      tool.invoke({
        relativePath,
        oldLineStart: 1,
        oldLineEnd: 2,
        oldText: 'wrong text',
        content: 'new',
        mode: 'replace_lines',
      })
    ).rejects.toThrow(/Validation failed/)
  })

  it('default mode is create', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'write-tool-test-'))
    const tool = getWriteTool({ projectPath: projectDir })
    const relativePath = 'default-mode.txt'
    const content = 'test'

    const out = await tool.invoke({ relativePath, content })

    expect(out).toContain('Successfully created')
  })
})
