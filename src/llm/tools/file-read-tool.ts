import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

export const getReadFileTool = ({ projectPath }: { projectPath: string }) => {
  return tool(
    async (input, config: ToolRuntime) => {
      config.writer?.(`Reading file: ${projectPath}/${input.relativePath}`)

      const fullPath = `${projectPath}/${input.relativePath}`

      try {
        const rawContent = await Bun.file(fullPath).text()

        config.writer?.(
          `File read successfully: ${rawContent.split('\n').length} lines`
        )

        return rawContent
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        throw new Error(`Failed to read file: ${msg}`)
      }
    },
    {
      name: 'read_file',
      description: 'Read a file from the project and return its content',
      schema: z.object({
        relativePath: z
          .string()
          .describe(
            'The relative path to the file within the project (e.g., src/utils/helper.ts)'
          ),
      }),
    }
  )
}
