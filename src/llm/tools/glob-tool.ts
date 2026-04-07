import { join } from 'node:path'
import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

import {
  resolveSearchRoot,
  shouldSkipRelativePath,
  toProjectRelativePath,
} from '@/llm/tools/local-project-path'
import { scanFilesWithGlob } from '@/llm/tools/project-fs'

const DEFAULT_MAX_RESULTS = 500

type GlobResult = {
  status: 'success'
  files: string[]
  truncated: boolean
}

async function collectGlobMatches(input: {
  projectPath: string
  globPattern: string
  relativeRoot?: string
  pathFilterRegex?: string
  maxResults: number
}): Promise<GlobResult> {
  const cwd = resolveSearchRoot(input.projectPath, input.relativeRoot)
  let pathFilter: RegExp | undefined
  if (input.pathFilterRegex !== undefined && input.pathFilterRegex !== '') {
    pathFilter = new RegExp(input.pathFilterRegex)
  }

  const files: string[] = []
  for await (const file of scanFilesWithGlob(input.globPattern, cwd)) {
    const absolutePath = join(cwd, file)
    const rel = toProjectRelativePath(input.projectPath, absolutePath)
    if (shouldSkipRelativePath(rel)) {
      continue
    }
    if (pathFilter && !pathFilter.test(rel)) {
      continue
    }
    files.push(rel)
    if (files.length >= input.maxResults) {
      return { status: 'success', files, truncated: true }
    }
  }

  return { status: 'success', files, truncated: false }
}

export const getGlobTool = ({ projectPath }: { projectPath: string }) => {
  return tool(
    async (input, config: ToolRuntime) => {
      const label = input.relativeRoot
        ? `${input.relativeRoot} / ${input.globPattern}`
        : input.globPattern
      config.writer?.(`Glob: ${label}`)

      try {
        const result = await collectGlobMatches({
          projectPath,
          globPattern: input.globPattern,
          relativeRoot: input.relativeRoot,
          pathFilterRegex: input.pathFilterRegex,
          maxResults: input.maxResults ?? DEFAULT_MAX_RESULTS,
        })
        config.writer?.(
          `Glob matched ${result.files.length} file(s)${result.truncated ? ' (truncated)' : ''}`
        )
        return result
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        throw new Error(`Glob failed: ${msg}`)
      }
    },
    {
      name: 'Glob',
      description: `Find files by pattern (**/*.ts, src/**/*.py). Use glob syntax; optionally filter paths with a regex. Skips node_modules, .git, dist, and similar directories.

Examples:
- globPattern: "**/*.ts" — all TypeScript files under the project
- globPattern: "src/**/*.py", relativeRoot: "" — Python under src
- pathFilterRegex: "^src/lib/" — keep only paths under src/lib/`,
      schema: z.object({
        globPattern: z
          .string()
          .describe(
            'Glob pattern relative to the search root (e.g. **/*.ts, src/**/*.py)'
          ),
        relativeRoot: z
          .string()
          .optional()
          .describe(
            'Optional subdirectory under the project to scan (e.g. src). Empty = project root.'
          ),
        pathFilterRegex: z
          .string()
          .optional()
          .describe(
            'Optional JavaScript regex tested against each path relative to project root (forward slashes)'
          ),
        maxResults: z
          .number()
          .int()
          .positive()
          .max(10_000)
          .optional()
          .describe('Max files to return (default 500, max 10000)'),
      }),
    }
  )
}
