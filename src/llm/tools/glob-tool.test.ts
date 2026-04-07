import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, it, expect, afterEach } from 'vitest'
import { getGlobTool } from '@/llm/tools/glob-tool'

describe('getGlobTool', () => {
  let projectDir: string | undefined

  afterEach(async () => {
    if (projectDir !== undefined) {
      await rm(projectDir, { recursive: true, force: true })
      projectDir = undefined
    }
  })

  it('returns matching paths relative to the project', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'glob-tool-'))
    await writeFile(join(projectDir, 'a.ts'), '', 'utf8')
    await writeFile(join(projectDir, 'b.py'), '', 'utf8')
    await mkdir(join(projectDir, 'node_modules', 'pkg'), { recursive: true })
    await writeFile(join(projectDir, 'node_modules', 'pkg', 'x.ts'), '', 'utf8')

    const tool = getGlobTool({ projectPath: projectDir })
    const out = (await tool.invoke({ globPattern: '**/*.ts' })) as {
      files: string[]
      truncated: boolean
    }

    expect(out.files).toEqual(['a.ts'])
    expect(out.truncated).toBe(false)
  })

  it('applies pathFilterRegex to relative paths', async () => {
    projectDir = await mkdtemp(join(tmpdir(), 'glob-tool-'))
    await writeFile(join(projectDir, 'keep.ts'), '', 'utf8')
    await mkdir(join(projectDir, 'skip'), { recursive: true })
    await writeFile(join(projectDir, 'skip', 'x.ts'), '', 'utf8')

    const tool = getGlobTool({ projectPath: projectDir })
    const out = (await tool.invoke({
      globPattern: '**/*.ts',
      pathFilterRegex: '^keep\\.',
    })) as { files: string[] }

    expect(out.files).toEqual(['keep.ts'])
  })
})
