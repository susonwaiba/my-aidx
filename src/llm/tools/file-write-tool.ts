import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

export const getWriteFileTool = ({ projectPath }: { projectPath: string }) => {
  return tool(
    async (input, config: ToolRuntime) => {
      config.writer?.(`Writing to file: ${projectPath}/${input.relativePath}`)

      try {
        const fullPath = `${projectPath}/${input.relativePath}`

        const dirPath = new URL(fullPath).pathname.slice(
          0,
          -new URL(input.relativePath).pathname.length
        )
        try {
          const dirExists = await Bun.file(dirPath).exists()
          if (!dirExists) {
            await Bun.$`mkdir -p ${dirPath}`
          }
          config.writer?.(`Directory created/verified: ${dirPath}`)
        } catch {
          // Directory might already exist or other error
        }

        let modifiedContent = ''
        const content = input.content ?? ''

        // Mode 1: Full file write - overwrite everything
        if (input.fullFileWrite) {
          modifiedContent = content
          config.writer?.(`Full file write: ${input.relativePath}`)
        }
        // Mode 2: Insert before a specific line
        else if (input.beforeLine !== undefined) {
          const currentContent = await Bun.file(fullPath).text()
          const lines = currentContent.split('\n')
          const insertIdx = Math.min(input.beforeLine, lines.length + 1) - 1
          const newLines = [
            ...lines.slice(0, insertIdx),
            ...content.split('\n'),
            ...lines.slice(insertIdx),
          ]
          modifiedContent = newLines.join('\n')
          config.writer?.(
            `Inserted ${content.split('\n').length} lines before line ${input.beforeLine}`
          )
        }
        // Mode 3: Insert after a specific line
        else if (input.afterLine !== undefined) {
          const currentContent = await Bun.file(fullPath).text()
          const lines = currentContent.split('\n')
          const insertIdx = Math.min(input.afterLine, lines.length)
          const newLines = [
            ...lines.slice(0, insertIdx),
            ...content.split('\n'),
            ...lines.slice(insertIdx),
          ]
          modifiedContent = newLines.join('\n')
          config.writer?.(
            `Inserted ${content.split('\n').length} lines after line ${input.afterLine}`
          )
        }
        // Mode 4: Replace line range (oldLineStart to oldLineEnd inclusive)
        else if (
          input.oldLineStart !== undefined &&
          input.oldLineEnd !== undefined
        ) {
          const currentContent = await Bun.file(fullPath).text()
          const lines = currentContent.split('\n')
          const startIdx = input.oldLineStart - 1
          const endIdx = input.oldLineEnd

          // Validate oldText matches if provided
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
            ...content.split('\n'),
            ...lines.slice(endIdx),
          ]
          modifiedContent = newLines.join('\n')
          config.writer?.(
            `Replaced lines ${input.oldLineStart}-${input.oldLineEnd} with ${content.split('\n').length} lines`
          )
        }
        // Mode 5: Find and replace (oldText only, replaces first match)
        else if (input.oldText) {
          const currentContent = await Bun.file(fullPath).text()
          const matchIdx = currentContent.indexOf(input.oldText)
          if (matchIdx === -1) {
            throw new Error(`Could not find text to replace:\n${input.oldText}`)
          }
          modifiedContent = currentContent.replace(input.oldText, content)
          config.writer?.(`Replaced text at position ${matchIdx}`)
        }
        // Mode 6: Append (default when only content is provided)
        else {
          let currentContent = ''
          try {
            currentContent = await Bun.file(fullPath).text()
          } catch {
            config.writer?.(`Creating new file: ${input.relativePath}`)
          }
          modifiedContent = currentContent + content
          config.writer?.(`Appended ${content.split('\n').length} lines`)
        }

        await Bun.write(fullPath, modifiedContent)
        config.writer?.(`File written successfully: ${input.relativePath}`)

        return `Successfully wrote to file: ${input.relativePath}`
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        throw new Error(`Failed to write file: ${msg}`)
      }
    },
    {
      name: 'write_file',
      description: `Write content to a file with flexible editing modes. Automatically creates parent directories if needed.

**Modes (use ONE mode per call):**

1. **full_file_write**: Set \`full_file_write=true\` - replaces entire file content with \`content\`

2. **insert_before**: Provide \`before_line\` (1-indexed) and \`content\` - inserts content before that line
   - Example: before_line=5 inserts new lines before line 5 (existing line 5 becomes line 6+)

3. **insert_after**: Provide \`after_line\` (1-indexed) and \`content\` - inserts content after that line
   - Example: after_line=5 inserts new lines after line 5

4. **replace_lines**: Provide \`old_line_start\`, \`old_line_end\`, and \`content\` - replaces the range (inclusive)
   - Example: old_line_start=3, old_line_end=7 replaces lines 3-7 with new content
   - Optional \`old_text\`: if provided, validates that lines match before replacing

5. **find_replace**: Provide \`old_text\` and \`content\` - replaces first occurrence of exact text

6. **append** (default): Provide only \`content\` - appends to end of existing file

**Examples:**
- Insert a function before line 10: \`before_line=10, content="// new function"\`
- Add logging after line 20: \`after_line=20, content="console.log('debug')"\`
- Replace lines 5-10: \`old_line_start=5, old_line_end=10, content="new content"\`
- Replace specific text: \`old_text="const foo", content="const bar"\`
- Overwrite file: \`full_file_write=true, content="entire new file"\`
- Append lines: \`content="\nmore content"\`

**Notes:**
- All line numbers are 1-indexed (line 1 is the first line)
- \`content\` can span multiple lines (use \`\\n\` for newlines)
- File is created automatically if it doesn't exist (except for insert/replace modes which require existing file)`,
      schema: z.object({
        relativePath: z
          .string()
          .describe(
            'The relative path to the file (e.g., src/utils/helper.ts)'
          ),
        content: z
          .string()
          .optional()
          .describe(
            'New content to write, insert, or append. Use \\n for multiple lines.'
          ),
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
        beforeLine: z
          .number()
          .optional()
          .describe(
            'Insert content BEFORE this line number (1-indexed). Content will appear before this line.'
          ),
        afterLine: z
          .number()
          .optional()
          .describe(
            'Insert content AFTER this line number (1-indexed). Content will appear after this line.'
          ),
        fullFileWrite: z
          .boolean()
          .default(false)
          .describe(
            'If true, replaces entire file with content. No other modes should be used.'
          ),
      }),
    }
  )
}
