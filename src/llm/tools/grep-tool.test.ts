import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, it, expect, afterEach } from 'vitest'
import { getGrepTool } from '@/llm/tools/grep-tool'

describe('getGrepTool', () => {
  let projectDir: string | undefined

  afterEach(async () => {
    if (projectDir !== undefined) {
      await rm(projectDir, { recursive: true, force: true })
      projectDir = undefined
    }
  })

  it('finds regex matches with line numbers', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'grep-tool-'))
    await mkdir(join(projectDir, 'src'), { recursive: true })
    await writeFile(
      join(projectDir, 'src', 'a.ts'),
      ['alpha', 'beta useMemo hook', 'gamma'].join('\n'),
      'utf8'
    )

    const tool = getGrepTool({ projectPath: projectDir })
    const out = (await tool.invoke({
      regexPattern: 'useMemo',
      fileGlob: '**/*.ts',
    })) as {
      matches: { path: string; line: number; text: string }[]
      truncatedMatches: boolean
    }

    expect(out.matches).toHaveLength(1)
    expect(out.matches[0]).toEqual({
      path: 'src/a.ts',
      line: 2,
      text: 'beta useMemo hook',
    })
    expect(out.truncatedMatches).toBe(false)
  })

  it('rejects invalid regex', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'grep-tool-'))
    const tool = getGrepTool({ projectPath: projectDir })

    await expect(
      tool.invoke({ regexPattern: '[unclosed', fileGlob: '*.ts' })
    ).rejects.toThrow(/Invalid regex/)
  })
})
