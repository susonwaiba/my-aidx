import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

export const getExecuteTerminalCommand = ({
  projectPath,
}: {
  projectPath: string
}) => {
  return tool(
    async (input, config: ToolRuntime) => {
      config.writer?.(
        `Executing terminal command in ${projectPath}: ${input.command}`
      )

      try {
        const process = await Bun.spawn(['sh', '-c', input.command], {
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
      name: 'execute_terminal',
      description: `Execute a terminal command in the project directory and return its output.

    This tool runs commands in the shell environment using sh -c with cwd option set to projectPath.

    Usage:
    - Provide \`command\` parameter with the shell command to execute relative to projectPath
    - Command can be simple (ls, cat file) or complex (pipelines, conditionals)
    - Output includes both stdout and stderr if applicable
    - Exit code determines success (0) vs failure (non-zero)

    Examples:
    - \`command="ls -la"\` - List files in project root
    - \`command="cat src/llm/tools/terminal.ts"\` - Read file
    - \`command="npm run build"\` - Run npm scripts
    - \`command="git status"\` - Check git status

    Safety notes:
    - Commands are executed in the shell environment within projectPath
    - Avoid potentially harmful commands (rm -rf /, curl to malicious URLs)
    - The tool streams updates via config.writer during execution`,
      schema: z.object({
        command: z
          .string()
          .describe(
            'The shell command to execute. Can include pipes, redirections, and multiple commands chained with && or ;'
          ),
      }),
    }
  )
}
