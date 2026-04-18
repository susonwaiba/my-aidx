import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

export const getBashTool = ({
  projectPath,
}: {
  projectPath: string
}) => {
  return tool(
    async (input, config: ToolRuntime) => {
      config.writer?.(
        `Executing bash command in ${projectPath}: ${input.command}`
      )

      try {
        const process = await Bun.spawn(['bash', '-c', input.command], {
          cwd: projectPath,
          stdout: 'pipe',
          stderr: 'pipe',
        })

        const exitCode = await process.exited

        const [stdout, stderr] = await Promise.all([
          (async () => {
            if (!process.stdout) return ''
            const reader = process.stdout.getReader()
            let buffer = ''
            while (true) {
              const { done, value } = await reader.read()
              if (done) break
              buffer += new TextDecoder().decode(value)
            }
            return buffer
          })(),
          (async () => {
            if (!process.stderr) return ''
            const reader = process.stderr.getReader()
            let buffer = ''
            while (true) {
              const { done, value } = await reader.read()
              if (done) break
              buffer += new TextDecoder().decode(value)
            }
            return buffer
          })(),
        ])

        config.writer?.(`Command completed with exit code: ${exitCode}`)

        if (exitCode === 0) {
          return {
            status: 'success',
            exitCode,
            stdout: stdout,
            stderr: stderr,
          }
        } else {
          return {
            status: 'error',
            exitCode,
            stdout: stdout,
            stderr: stderr,
          }
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        return {
          status: 'error',
          error: `Failed to execute command: ${msg}`,
        }
      }
    },
    {
      name: 'Bash',
      description: `Run terminal commands, scripts, git operations. Executes bash in the project directory and returns stdout, stderr, and exit code.

    This tool runs commands with \`bash -c\` and cwd set to the project root.

    Required inputs:
    - \`command\`: The bash command to run
    - \`description\`: A brief explanation of what the command does and why it's needed

    Usage:
    - Provide both \`command\` and \`description\` for every invocation
    - Supports pipelines, conditionals, and compound commands (\`&&\`, \`;\`)
    - Success is exit code 0; non-zero exit codes return status "error" with output preserved

    Examples:
    - \`command="ls -la", description="List all files in the project directory"\`
    - \`command="git status", description="Check current git state"\`
    - \`command="npm run build", description="Run production build"\`

    Safety:
    - Commands run in the project directory only
    - Avoid destructive or untrusted operations (e.g. \`rm -rf /\`, piping to shell from network)`,
      schema: z.object({
        command: z
          .string()
          .describe(
            'The bash command to run. May include pipes, redirections, and multiple commands chained with && or ;'
          ),
        description: z
          .string()
          .describe(
            'A brief description of what this command does and why it is needed. Helps the AI agent understand the purpose of executing this command.'
          ),
      }),
    }
  )
}
