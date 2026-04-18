import { dirname, join } from 'node:path'
import { access, constants, mkdir, writeFile } from 'node:fs/promises'
import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

type WriteMode = 'create' | 'replace' | 'find_replace' | 'replace_lines'

export const getWriteTool = ({ projectPath }: { projectPath: string }) => {
  return tool(
    async (input, config: ToolRuntime) => {
      const fullPath = join(projectPath, input.relativePath)
      const mode: WriteMode = input.mode || 'create'

      try {
        await mkdir(dirname(fullPath), { recursive: true })
        config.writer?.(`Directory ensured: ${dirname(fullPath)}`)

        let fileExists = false
        try {
          await access(fullPath, constants.F_OK)
          fileExists = true
        } catch {
          fileExists = false
        }

        if (mode === 'create') {
          if (fileExists) {
            throw new Error(
              `File already exists: ${input.relativePath}. Use mode: "replace" to overwrite, or mode: "find_replace" / mode: "replace_lines" to edit.`
            )
          }
          await writeFile(fullPath, input.content || '', 'utf8')
          config.writer?.(`File created: ${input.relativePath}`)
          return `Successfully created file: ${input.relativePath}`
        }

        if (mode === 'replace') {
          if (!fileExists) {
            throw new Error(
              `File does not exist: ${input.relativePath}. Use mode: "create" to make a new file.`
            )
          }
          await writeFile(fullPath, input.content || '', 'utf8')
          config.writer?.(`File overwritten: ${input.relativePath}`)
          return `Successfully overwritten file: ${input.relativePath}`
        }

        if (!fileExists) {
          throw new Error(
            `File does not exist: ${input.relativePath}. Use mode: "create" to make a new file.`
          )
        }

        if (mode === 'replace_lines') {
          if (input.oldLineStart === undefined || input.oldLineEnd === undefined) {
            throw new Error(
              'mode: "replace_lines" requires oldLineStart and oldLineEnd (both required).'
            )
          }
          const currentContent = await Bun.file(fullPath).text()
          const lines = currentContent.split('\n')
          const startIdx = input.oldLineStart - 1
          const endIdx = input.oldLineEnd

          if (input.oldText) {
            const rangeLines = lines.slice(startIdx, endIdx)
            const expected = input.oldText.trim()
            const actual = rangeLines.join('\n').trim()
            if (expected !== actual) {
              throw new Error(
                `Validation failed: content at lines ${input.oldLineStart}-${input.oldLineEnd} does not match oldText.\nExpected:\n${expected}\n\nActual:\n${actual}`
              )
            }
          }

          const newLines = [
            ...lines.slice(0, startIdx),
            ...(input.content || '').split('\n'),
            ...lines.slice(endIdx),
          ]
          const modifiedContent = newLines.join('\n')
          await Bun.write(fullPath, modifiedContent)
          config.writer?.(`Replaced lines ${input.oldLineStart}-${input.oldLineEnd}`)
          return `Successfully replaced lines ${input.oldLineStart}-${input.oldLineEnd} in: ${input.relativePath}`
        }

        if (mode === 'find_replace') {
          if (!input.oldText) {
            throw new Error('mode: "find_replace" requires oldText (the text to find).')
          }
          const currentContent = await Bun.file(fullPath).text()
          const matchIdx = currentContent.indexOf(input.oldText)
          if (matchIdx === -1) {
            throw new Error(
              `Could not find oldText in file: ${input.relativePath}\n\nText to find:\n${input.oldText}`
            )
          }
          const modifiedContent = currentContent.replace(
            input.oldText,
            input.content || ''
          )
          await Bun.write(fullPath, modifiedContent)
          config.writer?.(`Replaced text at position ${matchIdx}`)
          return `Successfully replaced text in: ${input.relativePath}`
        }

        throw new Error(`Unknown mode: ${mode}`)
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        throw new Error(`Write failed: ${msg}`)
      }
    },
    {
      name: 'Write',
      description: `Write or edit files. Use the mode parameter to select operation type.

**mode: "create" (default)** - Create a new file
- Fails if file already exists
- For new files only

**mode: "replace"** - Overwrite an existing file
- Fails if file does not exist
- Replaces entire file content

**mode: "find_replace"** - Find and replace text
- Requires: oldText (what to find), content (replacement)
- Replaces FIRST occurrence only
- Case-sensitive exact match
- Add oldText for validation (optional)

**mode: "replace_lines"** - Replace specific line range
- Requires: oldLineStart, oldLineEnd (both 1-indexed, inclusive)
- Example: oldLineStart=3, oldLineEnd=5 replaces lines 3, 4, and 5
- Optional: oldText for validation (ensures lines match before replacing)

**Parameters:**
- relativePath: File path (e.g., "src/utils/helper.ts")
- content: New content to write. Use \\n for newlines.
- oldText: Text to find (find_replace) or validate (replace_lines)
- oldLineStart: Start line number (1-indexed, inclusive)
- oldLineEnd: End line number (1-indexed, inclusive)`,
      schema: z.object({
        relativePath: z
          .string()
          .describe('The relative path to the file (e.g., src/utils/helper.ts)'),
        content: z
          .string()
          .describe('Content to write. Use \\n for newlines.'),
        mode: z
          .enum(['create', 'replace', 'find_replace', 'replace_lines'])
          .optional()
          .describe(
            'Operation mode: "create" (default), "replace" (overwrite), "find_replace", or "replace_lines"'
          ),
        oldText: z
          .string()
          .optional()
          .describe(
            'Text to find (mode: "find_replace") or validate content (mode: "replace_lines")'
          ),
        oldLineStart: z
          .number()
          .optional()
          .describe('Start line (1-indexed, inclusive) for mode: "replace_lines"'),
        oldLineEnd: z
          .number()
          .optional()
          .describe('End line (1-indexed, inclusive) for mode: "replace_lines"'),
      }),
    }
  )
}