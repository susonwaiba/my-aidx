import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

export const getReadTool = ({ projectPath }: { projectPath: string }) => {
  return tool(
    async (input, config: ToolRuntime) => {
      config.writer?.(`Reading file: ${projectPath}/${input.relativePath}`)

      const fullPath = `${projectPath}/${input.relativePath}`

      try {
        const rawContent = await Bun.file(fullPath).text()

        const lines = rawContent.split('\n')
        const numberedContent = lines
          .map((line, index) => `${index + 1}\t${line}`)
          .join('\n')

        config.writer?.(`File read successfully: ${lines.length} lines`)

        return numberedContent
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        throw new Error(`Failed to read file: ${msg}`)
      }
    },
    {
      name: 'Read',
      description:
        'Read any file in the working directory. You must make sure file exists using Glob and Grep tools.',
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
