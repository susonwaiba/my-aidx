import { join } from 'node:path'
import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

import {
  resolveSearchRoot,
  shouldSkipRelativePath,
  toProjectRelativePath,
} from '@/llm/tools/local-project-path'
import {
  fileByteSize,
  readUtf8File,
  scanFilesWithGlob,
} from '@/llm/tools/project-fs'

const DEFAULT_FILE_GLOB = '**/*'
const DEFAULT_MAX_MATCHES = 200
const DEFAULT_MAX_FILES = 2000
const MAX_LINE_CHARS = 400
const MAX_FILE_BYTES = 512 * 1024

export type GrepMatch = {
  path: string
  line: number
  text: string
}

type GrepResult = {
  status: 'success'
  matches: GrepMatch[]
  filesScanned: number
  truncatedMatches: boolean
  truncatedFiles: boolean
}

function buildLineRegex(pattern: string, flags: string | undefined): RegExp {
  const safeFlags = (flags ?? '').replace(/g/g, '')
  return new RegExp(pattern, safeFlags)
}

async function grepProject(input: {
  projectPath: string
  regexPattern: string
  regexFlags?: string
  fileGlob: string
  relativeRoot?: string
  maxMatches: number
  maxFiles: number
}): Promise<GrepResult> {
  const cwd = resolveSearchRoot(input.projectPath, input.relativeRoot)
  const lineRe = buildLineRegex(input.regexPattern, input.regexFlags)

  const matches: GrepMatch[] = []
  let filesScanned = 0
  let truncatedFiles = false

  for await (const file of scanFilesWithGlob(input.fileGlob, cwd)) {
    if (filesScanned >= input.maxFiles) {
      truncatedFiles = true
      break
    }

    const absolutePath = join(cwd, file)
    const rel = toProjectRelativePath(input.projectPath, absolutePath)
    if (shouldSkipRelativePath(rel)) {
      continue
    }

    filesScanned += 1

    let size = 0
    try {
      size = await fileByteSize(absolutePath)
    } catch {
      continue
    }
    if (size > MAX_FILE_BYTES) {
      continue
    }

    let text: string
    try {
      text = await readUtf8File(absolutePath)
    } catch {
      continue
    }

    const lines = text.split('\n')
    let lineNum = 0
    for (const line of lines) {
      lineNum += 1
      if (lineRe.test(line)) {
        const slice =
          line.length > MAX_LINE_CHARS
            ? `${line.slice(0, MAX_LINE_CHARS)}…`
            : line
        matches.push({ path: rel, line: lineNum, text: slice })
        if (matches.length >= input.maxMatches) {
          return {
            status: 'success',
            matches,
            filesScanned,
            truncatedMatches: true,
            truncatedFiles,
          }
        }
      }
    }
  }

  return {
    status: 'success',
    matches,
    filesScanned,
    truncatedMatches: false,
    truncatedFiles,
  }
}

export const getGrepTool = ({ projectPath }: { projectPath: string }) => {
  return tool(
    async (input, config: ToolRuntime) => {
      config.writer?.(`Grep pattern: ${input.regexPattern}`)

      try {
        buildLineRegex(input.regexPattern, input.regexFlags)
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        throw new Error(`Invalid regex: ${msg}`)
      }

      try {
        const result = await grepProject({
          projectPath,
          regexPattern: input.regexPattern,
          regexFlags: input.regexFlags,
          fileGlob: input.fileGlob ?? DEFAULT_FILE_GLOB,
          relativeRoot: input.relativeRoot,
          maxMatches: input.maxMatches ?? DEFAULT_MAX_MATCHES,
          maxFiles: input.maxFiles ?? DEFAULT_MAX_FILES,
        })
        config.writer?.(
          `Grep: ${result.matches.length} match(es) in ${result.filesScanned} file(s)`
        )
        return result
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        throw new Error(`Grep failed: ${msg}`)
      }
    },
    {
      name: 'Grep',
      description: `Search file contents with a JavaScript-style regex (line by line). Optionally limit files with a glob. Skips large files (>${MAX_FILE_BYTES / 1024}KB), binary-unreadable files, node_modules, .git, and similar.

Examples:
- regexPattern: "useMemo", fileGlob: "**/*.{ts,tsx}"
- regexPattern: "export\\s+async", regexFlags: "i"`,
      schema: z.object({
        regexPattern: z
          .string()
          .describe(
            'Regex source (same as RegExp constructor first argument), matched per line'
          ),
        regexFlags: z
          .string()
          .optional()
          .describe(
            'Optional flags (e.g. i). Avoid "g" for line scans; it is stripped internally.'
          ),
        fileGlob: z
          .string()
          .optional()
          .describe(
            `Glob relative to search root for files to read (default "${DEFAULT_FILE_GLOB}")`
          ),
        relativeRoot: z
          .string()
          .optional()
          .describe(
            'Optional subdirectory under the project to search (empty = project root)'
          ),
        maxMatches: z
          .number()
          .int()
          .positive()
          .max(5000)
          .optional()
          .describe(`Max matches to return (default ${DEFAULT_MAX_MATCHES})`),
        maxFiles: z
          .number()
          .int()
          .positive()
          .max(50_000)
          .optional()
          .describe(`Max files to scan (default ${DEFAULT_MAX_FILES})`),
      }),
    }
  )
}
