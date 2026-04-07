import { dirname, join } from 'node:path'
import { access, constants, mkdir, writeFile } from 'node:fs/promises'
import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

export const getWriteTool = ({ projectPath }: { projectPath: string }) => {
  return tool(
    async (input, config: ToolRuntime) => {
      config.writer?.(`Creating file: ${projectPath}/${input.relativePath}`)

      const fullPath = join(projectPath, input.relativePath)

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
        if (fileExists) {
          throw new Error(
            `File already exists: ${input.relativePath}. Use Edit tool to modify existing files.`
          )
        }

        await writeFile(fullPath, input.content, 'utf8')
        config.writer?.(`File created successfully: ${input.relativePath}`)

        return `Successfully created file: ${input.relativePath}`
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        throw new Error(`Failed to create file: ${msg}`)
      }
    },
    {
      name: 'Write',
      description:
        'Create new files. Use this tool when you need to create a file that does not exist yet.',
      schema: z.object({
        relativePath: z
          .string()
          .describe(
            'The relative path to the file (e.g., src/utils/helper.ts)'
          ),
        content: z
          .string()
          .describe('The content to write to the file. Use \\n for newlines.'),
      }),
    }
  )
}
