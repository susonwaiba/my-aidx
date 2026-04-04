import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

export interface HarnessStreamCallbacks {
  onChunk?: (content: string) => void
  onToolUse?: (toolUse: {
    name: string
    input: Record<string, unknown>
    output?: string
    status: 'started' | 'completed' | 'error'
  }) => void
  onThinking?: (thinking: string) => void
  onComplete?: (result: { content: string; exitCode: number }) => void
  onSessionId?: (sessionId: string) => void
}

export interface HarnessMessage {
  type: string
  subtype?: string
  message?: {
    content: Array<{ type: string; text?: string; thinking?: string }>
    usage?: { input_tokens: number; output_tokens: number }
  }
  result?: string
  session_id?: string
  model?: string
  total_cost_usd?: number
  usage?: {
    input_tokens: number
    output_tokens: number
    cache_read_input_tokens?: number
  }
  tool_use?: {
    name: string
    id: string
    input: Record<string, unknown>
  }
}

export const getExecuteHarnessCommand = ({
  projectPath,
  harnessType,
}: {
  projectPath: string
  harnessType: string
}) => {
  return tool(
    async (input, config: ToolRuntime) => {
      const command = input.command
      console.log('[HARNESS TOOL] Invoked with:', {
        command,
        harness: input.harness,
        projectPath,
        harnessType,
      })
      console.log('[HARNESS TOOL] Config writer:', typeof config.writer)
      config.writer?.(
        `Executing ${harnessType} harness in ${projectPath}: ${command}`
      )

      const callbacks: HarnessStreamCallbacks = {
        onChunk: (content: string) => {
          config.writer?.(content)
        },
        onToolUse: (toolUse) => {
          if (toolUse.status === 'started') {
            config.writer?.(`[Tool: ${toolUse.name}]`)
          } else if (toolUse.status === 'completed' && toolUse.output) {
            config.writer?.(`[Tool Result: ${toolUse.output}]`)
          }
        },
        onThinking: (thinking: string) => {
          config.writer?.(`[Thinking: ${thinking}]`)
        },
      }

      try {
        const result = await executeHarnessCommand({
          command,
          projectPath,
          harnessType,
          callbacks,
        })

        console.log('[HARNESS TOOL] Result:', {
          status: result.status,
          exitCode: result.exitCode,
          contentLength: result.content.length,
          contentPreview: result.content.slice(0, 500),
          toolUsesCount: result.toolUses?.length,
        })

        return result
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        return {
          status: 'error',
          error: `Failed to execute harness command: ${msg}`,
        }
      }
    },
    {
      name: 'execute_harness',
      description: `Execute a CLI harness tool (like claude, codex, gemini, opencode) with streaming output support.

    This tool spawns a harness CLI process and streams its output in real-time. The harness tool typically:
    - Outputs JSON lines (NDJSON) to stdout
    - Uses specific message types: system, assistant, result, tool_use
    - Supports streaming of text, thinking, and tool calls

    Usage:
    - Provide \`command\` parameter with the prompt/message to send to the harness
    - Provide \`harness\` parameter to specify which harness tool to use
    - Output is streamed and includes tool execution results

    Examples:
    - \`command="Explain this code", harness="claude"\` - Run Claude CLI
    - \`command="Refactor this function", harness="opencode"\` - Run OpenCode

    Supported harnesses: claude, codex, gemini, opencode`,
      schema: z.object({
        command: z
          .string()
          .describe('The prompt/command to send to the harness tool'),
        harness: z
          .enum(['claude', 'codex', 'gemini', 'opencode'])
          .optional()
          .describe('The harness tool to use (defaults to claude)'),
      }),
    }
  )
}

export async function executeHarnessCommand({
  command,
  projectPath,
  harnessType,
  callbacks,
  abortSignal,
  existingSessionId,
}: {
  command: string
  projectPath: string
  harnessType: string
  callbacks?: HarnessStreamCallbacks
  abortSignal?: AbortSignal
  existingSessionId?: string
}): Promise<{
  status: string
  exitCode: number
  content: string
  sessionId?: string
  toolUses?: Array<{
    name: string
    id: string
    input: Record<string, unknown>
    output?: string
  }>
}> {
  const harness = harnessType || 'claude'
  const harnessCommand = buildHarnessCommand(
    harness,
    command,
    existingSessionId
  )

  console.log('[HARNESS] Starting harness command:', harnessCommand)
  console.log('[HARNESS] Working directory:', projectPath)

  const process = Bun.spawn(['sh', '-c', harnessCommand], {
    cwd: projectPath,
    stdout: 'pipe',
    stderr: 'pipe',
  })

  const decoder = new TextDecoder()
  let buffer = ''
  let finalContent = ''
  let exitCode = 0
  let capturedSessionId = existingSessionId
  const toolUses: Array<{
    name: string
    id: string
    input: Record<string, unknown>
    output?: string
  }> = []

  const readStream = async () => {
    if (!process.stdout) return

    const reader = process.stdout.getReader()

    while (true) {
      if (abortSignal?.aborted) {
        process.kill()
        break
      }

      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        if (!line.trim()) continue

        console.log('[HARNESS] Raw line:', line.slice(0, 200))

        try {
          const data: HarnessMessage = JSON.parse(line)
          console.log('[HARNESS] Parsed JSON:', data.type)
          const parsed = parseHarnessMessage(data, callbacks)

          if (parsed.sessionId) {
            capturedSessionId = parsed.sessionId
          }

          if (parsed.content) {
            finalContent += parsed.content
          }

          if (parsed.toolUse) {
            const existingIndex = toolUses.findIndex(
              (t) => t.id === parsed.toolUse!.id
            )
            if (existingIndex >= 0) {
              toolUses[existingIndex] = {
                ...toolUses[existingIndex],
                ...parsed.toolUse,
              }
            } else {
              toolUses.push(parsed.toolUse)
            }
          }
        } catch (e) {
          console.log('[HARNESS] Non-JSON line (as chunk):', line.slice(0, 200))
          callbacks?.onChunk?.(line)
          finalContent += line
        }
      }
    }

    if (buffer) {
      try {
        const data: HarnessMessage = JSON.parse(buffer)
        const parsed = parseHarnessMessage(data, callbacks)
        if (parsed.content) {
          finalContent += parsed.content
        }
      } catch {
        finalContent += buffer
      }
    }
  }

  const readStderr = async () => {
    if (!process.stderr) return

    const reader = process.stderr.getReader()
    while (true) {
      if (abortSignal?.aborted) break

      const { done, value } = await reader.read()
      if (done) break

      const errorText = decoder.decode(value)
      if (errorText.trim()) {
        callbacks?.onChunk?.(`\n[Error: ${errorText}]`)
      }
    }
  }

  await Promise.all([readStream(), readStderr()])

  exitCode = await process.exited

  callbacks?.onComplete?.({
    content: finalContent,
    exitCode,
  })

  return {
    status: exitCode === 0 ? 'success' : 'error',
    exitCode,
    content: finalContent,
    sessionId: capturedSessionId,
    toolUses,
  }
}

function parseHarnessMessage(
  data: HarnessMessage,
  callbacks?: HarnessStreamCallbacks
): {
  content?: string
  sessionId?: string
  toolUse?: {
    name: string
    id: string
    input: Record<string, unknown>
    output?: string
  }
} {
  const result: {
    content?: string
    sessionId?: string
    toolUse?: {
      name: string
      id: string
      input: Record<string, unknown>
      output?: string
    }
  } = {}

  console.log('[HARNESS] Raw message type:', data.type)
  console.log('[HARNESS] Raw data:', JSON.stringify(data, null, 2))

  if (data.type === 'system') {
    if (data.session_id) {
      result.sessionId = data.session_id
      console.log('[HARNESS] Session ID captured:', data.session_id)
      callbacks?.onSessionId?.(data.session_id)
    }
  } else if (data.type === 'assistant' && data.message) {
    const content = data.message.content || []
    for (const item of content) {
      if (item.type === 'text' && item.text) {
        console.log('[HARNESS] Text chunk:', item.text)
        callbacks?.onChunk?.(item.text)
        result.content = (result.content || '') + item.text
      } else if (item.type === 'thinking' && item.thinking) {
        console.log('[HARNESS] Thinking:', item.thinking)
        callbacks?.onThinking?.(item.thinking)
      }
    }
  } else if (data.type === 'tool_use' && data.tool_use) {
    console.log('[HARNESS] Tool use:', data.tool_use)
    callbacks?.onToolUse?.({
      name: data.tool_use.name,
      input: data.tool_use.input,
      status: 'started',
    })
    result.toolUse = {
      name: data.tool_use.name,
      id: data.tool_use.id,
      input: data.tool_use.input,
    }
  } else if (data.type === 'result' || data.type === 'complete') {
    console.log('[HARNESS] Result:', data.result)
    if (data.result) {
      result.content = data.result
    }
  }

  return result
}

function buildHarnessCommand(
  harness: string,
  command: string,
  existingSessionId?: string
): string {
  const escapedCommand = command.replace(/"/g, '\\"')

  switch (harness) {
    case 'claude':
      const sessionFlag = existingSessionId
        ? `--session-id ${existingSessionId}`
        : ''
      return `claude --verbose --print --output-format=stream-json ${sessionFlag} "${escapedCommand}"`
    case 'opencode':
      return `opencode "${escapedCommand}"`
    case 'gemini':
      return `gemini-cli "${escapedCommand}"`
    case 'codex':
      return `codex "${escapedCommand}"`
    default:
      const defaultSessionFlag = existingSessionId
        ? `--session-id ${existingSessionId}`
        : ''
      return `claude --verbose --print --output-format=stream-json ${defaultSessionFlag} "${escapedCommand}"`
  }
}
