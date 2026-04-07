import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

export const getEditTool = ({ projectPath }: { projectPath: string }) => {
  return tool(
    async (input, config: ToolRuntime) => {
      config.writer?.(`Editing file: ${projectPath}/${input.relativePath}`)

      const fullPath = `${projectPath}/${input.relativePath}`

      try {
        const fileExists = await Bun.file(fullPath).exists()
        if (!fileExists) {
          throw new Error(
            `File does not exist: ${input.relativePath}. Use Write tool to create new files.`
          )
        }

        let modifiedContent = ''

        if (
          input.oldLineStart !== undefined &&
          input.oldLineEnd !== undefined
        ) {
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
                `Text mismatch at lines ${input.oldLineStart}-${input.oldLineEnd}.\nExpected:\n${expected}\n\nActual:\n${actual}`
              )
            }
          }

          const newLines = [
            ...lines.slice(0, startIdx),
            ...input.newContent.split('\n'),
            ...lines.slice(endIdx),
          ]
          modifiedContent = newLines.join('\n')
          config.writer?.(
            `Replaced lines ${input.oldLineStart}-${input.oldLineEnd} with ${input.newContent.split('\n').length} lines`
          )
        } else if (input.oldText) {
          const currentContent = await Bun.file(fullPath).text()
          const matchIdx = currentContent.indexOf(input.oldText)
          if (matchIdx === -1) {
            throw new Error(`Could not find text to replace:\n${input.oldText}`)
          }
          modifiedContent = currentContent.replace(
            input.oldText,
            input.newContent
          )
          config.writer?.(`Replaced text at position ${matchIdx}`)
        } else {
          throw new Error(
            'Must provide either oldText or oldLineStart/oldLineEnd for editing.'
          )
        }

        await Bun.write(fullPath, modifiedContent)
        config.writer?.(`File edited successfully: ${input.relativePath}`)

        return `Successfully edited file: ${input.relativePath}`
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        throw new Error(`Failed to edit file: ${msg}`)
      }
    },
    {
      name: 'Edit',
      description: `Make precise edits to existing files. Use when modifying content in files that already exist.

**Modes (use ONE mode per call):**

1. **replace_lines**: Provide \`old_line_start\`, \`old_line_end\`, and \`new_content\` - replaces the line range (inclusive)
   - Example: old_line_start=3, old_line_end=7, new_content="new content" replaces lines 3-7

2. **find_replace**: Provide \`old_text\` and \`new_content\` - replaces first occurrence of exact text
   - Example: old_text="const foo", new_content="const bar"

**Notes:**
- All line numbers are 1-indexed (line 1 is the first line)
- \`new_content\` can span multiple lines (use \`\\n\` for newlines)
- If \`old_text\` is provided with line range, it validates that lines match before replacing`,
      schema: z.object({
        relativePath: z
          .string()
          .describe(
            'The relative path to the file (e.g., src/utils/helper.ts)'
          ),
        newContent: z
          .string()
          .describe('New content to replace with. Use \\n for multiple lines.'),
        oldText: z
          .string()
          .optional()
          .describe(
            'Text to find and replace (exact match, first occurrence). Also used for validation in replace_lines mode.'
          ),
        oldLineStart: z
          .number()
          .optional()
          .describe(
            'Starting line (1-indexed, inclusive) for replacement range. Use with old_line_end.'
          ),
        oldLineEnd: z
          .number()
          .optional()
          .describe(
            'Ending line (1-indexed, inclusive) for replacement range. Use with old_line_start.'
          ),
      }),
    }
  )
}
