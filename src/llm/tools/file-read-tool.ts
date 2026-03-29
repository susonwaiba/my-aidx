import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

export const getReadFileTool = ({ projectPath }: { projectPath: string }) => {
  return tool(
    async (input, config: ToolRuntime) => {
      config.writer?.(`Reading file: ${projectPath}/${input.relativePath}`)

      const fullPath = `${projectPath}/${input.relativePath}`

      try {
        // Read and format content with line numbers
        const rawContent = await Bun.file(fullPath).text()

        // Split into lines and add line numbers
        const lines = rawContent.split('\n')
        const numberedLines = lines.map(
          (line, index) => `${index + 1}\t${line}`
        )
        const formattedContent = numberedLines.join('\n')

        config.writer?.(`File read successfully: ${lines.length} lines`)

        return formattedContent
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        throw new Error(`Failed to read file: ${msg}`)
      }
    },
    {
      name: 'read_file',
      description:
        'Read a file from the project and return content with line numbers',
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
