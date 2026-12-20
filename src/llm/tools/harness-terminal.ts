import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

import {
  isHarnessSessionAuto,
  mapEffortToCodexReasoningEffort,
} from '@/lib/code-harness-session'
import {
  applyClaudeStreamEvent,
  createEmptyLlmHiResponse,
  parseClaudeCodeStreamObject,
  resetLlmHiResponseSegmentFields,
  snapshotLlmHiLikeState,
  type ClaudeStreamEvent,
  type LlmHiLikeResponse,
} from '@/llm/tools/claude-code-stream-json'
import { createCodexStreamParser } from '@/llm/tools/codex-exec-stream-json'
import { createCursorAgentStreamParser } from '@/llm/tools/cursor-agent-stream-json'
import {
  createGeminiStreamParser,
  extractFirstBalancedJsonFromLine,
} from '@/llm/tools/gemini-cli-stream-json'
import { parseOpencodeRunStreamObject } from '@/llm/tools/opencode-run-stream-json'

export type { LlmHiLikeResponse } from '@/llm/tools/claude-code-stream-json'

export interface HarnessStreamCallbacks {
  onChunk?: (content: string) => void
  onToolUse?: (toolUse: {
    id?: string
    name: string
    input: Record<string, unknown>
    output?: string
    status: 'started' | 'completed' | 'error'
  }) => void
  /** Claude Code `user` lines with `tool_result` blocks (stdout/stderr text). */
  onToolResult?: (payload: {
    toolUseId: string
    content: string
    isError: boolean
  }) => void | Promise<void>
  /** Full tool_calls snapshot after a tool invocation or result (for UI / persistence). */
  onToolCallsUpdated?: (
    toolCalls: Array<{
      id: string
      name: string
      args: Record<string, unknown>
      output?: string
      is_error?: boolean
    }>
  ) => void
  onThinking?: (thinking: string) => void
  onComplete?: (result: {
    content: string
    exitCode: number
    llmResponse?: LlmHiLikeResponse
  }) => void
  onSessionId?: (sessionId: string) => void
  /**
   * Claude Code emits a new `message.id` per assistant turn; snapshot the ended segment
   * before accumulators reset for the next turn.
   */
  onAssistantSegmentBoundary?: (payload: {
    previousClaudeMessageId: string
    nextClaudeMessageId: string
    endedSegment: LlmHiLikeResponse
  }) => void | Promise<void>
}

/** Non–Claude Code harnesses: loose NDJSON shape */
interface GenericHarnessMessage {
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

function createPendingHarnessMessageId(): string {
  return `harness-pending-${crypto.randomUUID()}`
}

function mergeToolUsesFromLlm(
  map: Map<
    string,
    {
      name: string
      id: string
      input: Record<string, unknown>
      output?: string
    }
  >,
  llmState: LlmHiLikeResponse
): void {
  for (const tc of llmState.tool_calls) {
    map.set(tc.id, {
      name: tc.name,
      id: tc.id,
      input: tc.args,
      output: tc.output,
    })
  }
}

/** Codex / Gemini / similar CLIs log benign status lines to stderr; avoid showing as chat content. */
const BENIGN_HARNESS_STDERR_SUBSTRINGS = [
  'reading additional input from stdin',
  'yolo mode is enabled',
  'all tool calls will be automatically approved',
  'loaded cached credentials',
  'skill conflict detected',
] as const

function isBenignHarnessStderrLine(line: string): boolean {
  const normalized = line.toLowerCase().trim()
  return BENIGN_HARNESS_STDERR_SUBSTRINGS.some((s) => normalized.includes(s))
}

/**
 * Forwards harness stderr to the UI only when it is not known noise.
 * Uses a neutral label so real stderr is not mislabeled as a thrown Error.
 */
function forwardHarnessStderrToCallbacks(
  errorText: string,
  callbacks: HarnessStreamCallbacks | undefined
): void {
  const lines = errorText.split('\n')
  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed.length === 0) {
      continue
    }
    if (isBenignHarnessStderrLine(trimmed)) {
      console.log('[HARNESS] stderr (suppressed in chat):', trimmed)
      continue
    }
    callbacks?.onChunk?.(`\n[Harness stderr]\n${trimmed}\n`)
  }
}

function syncToolUsesFromMap(
  map: Map<
    string,
    {
      name: string
      id: string
      input: Record<string, unknown>
      output?: string
    }
  >,
  toolUses: Array<{
    name: string
    id: string
    input: Record<string, unknown>
    output?: string
  }>
): void {
  toolUses.length = 0
  for (const v of map.values()) {
    toolUses.push(v)
  }
}

/** Claude `message.id` and Codex `item.id` for `agent_message` segments. */
async function dispatchClaudeEvents(
  events: ClaudeStreamEvent[],
  callbacks: HarnessStreamCallbacks | undefined,
  llmState: LlmHiLikeResponse,
  flags: {
    sessionIdCallbackSent: boolean
    sawAssistantText: boolean
  },
  segmentTracker: { currentSegmentMessageId: string | null },
  transcriptAccumulator: { parts: string[] }
): Promise<{ sessionIdCallbackSent: boolean; sawAssistantText: boolean }> {
  let sessionIdCallbackSent = flags.sessionIdCallbackSent
  let sawAssistantText = flags.sawAssistantText

  for (const event of events) {
    if (event.kind === 'assistant_message_id') {
      const nextId = event.messageId
      if (
        segmentTracker.currentSegmentMessageId != null &&
        segmentTracker.currentSegmentMessageId !== nextId
      ) {
        const endedSegment = snapshotLlmHiLikeState(llmState)
        transcriptAccumulator.parts.push(endedSegment.content)
        await callbacks?.onAssistantSegmentBoundary?.({
          previousClaudeMessageId: segmentTracker.currentSegmentMessageId,
          nextClaudeMessageId: nextId,
          endedSegment,
        })
        resetLlmHiResponseSegmentFields(llmState)
      }
    }

    applyClaudeStreamEvent(llmState, event)

    if (event.kind === 'assistant_message_id') {
      segmentTracker.currentSegmentMessageId = event.messageId
    }

    switch (event.kind) {
      case 'session': {
        if (!sessionIdCallbackSent) {
          callbacks?.onSessionId?.(event.sessionId)
          sessionIdCallbackSent = true
        }
        break
      }
      case 'assistant_text': {
        sawAssistantText = true
        callbacks?.onChunk?.(event.text)
        break
      }
      case 'assistant_thinking': {
        callbacks?.onThinking?.(event.text)
        break
      }
      case 'tool_use': {
        callbacks?.onToolUse?.({
          id: event.id,
          name: event.name,
          input: event.input,
          status: 'started',
        })
        break
      }
      case 'tool_result': {
        await callbacks?.onToolResult?.({
          toolUseId: event.toolUseId,
          content: event.content,
          isError: event.isError,
        })
        const tc = llmState.tool_calls.find((t) => t.id === event.toolUseId)
        callbacks?.onToolUse?.({
          id: event.toolUseId,
          name: tc?.name ?? 'tool',
          input: tc?.args ?? {},
          output: event.content,
          status: event.isError ? 'error' : 'completed',
        })
        break
      }
      case 'result': {
        if (event.sessionId && !sessionIdCallbackSent) {
          callbacks?.onSessionId?.(event.sessionId)
          sessionIdCallbackSent = true
        }
        if (event.resultText && !sawAssistantText) {
          callbacks?.onChunk?.(event.resultText)
          sawAssistantText = true
        }
        break
      }
      default: {
        break
      }
    }
  }

  return { sessionIdCallbackSent, sawAssistantText }
}

function parseGenericHarnessMessage(
  data: GenericHarnessMessage,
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

  if (data.type === 'system') {
    if (data.session_id) {
      result.sessionId = data.session_id
      callbacks?.onSessionId?.(data.session_id)
    }
  } else if (data.type === 'assistant' && data.message) {
    if (data.session_id) {
      result.sessionId = data.session_id
      callbacks?.onSessionId?.(data.session_id)
    }
    const content = data.message.content || []
    for (const item of content) {
      if (item.type === 'text' && item.text) {
        callbacks?.onChunk?.(item.text)
        result.content = (result.content || '') + item.text
      } else if (item.type === 'thinking' && item.thinking) {
        callbacks?.onThinking?.(item.thinking)
      }
    }
  } else if (data.type === 'tool_use' && data.tool_use) {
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
    if (data.session_id) {
      result.sessionId = data.session_id
      callbacks?.onSessionId?.(data.session_id)
    }
    if (data.result) {
      result.content = data.result
    }
  }

  return result
}

export const getExecuteHarnessCommand = ({
  projectPath,
  harnessType,
  existingSessionId,
}: {
  projectPath: string
  harnessType: string
  /** When set (e.g. from Chat.harnessSessionId), Claude resumes this session instead of starting new. */
  existingSessionId?: string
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
        onSessionId: (sessionId: string) => {
          config.writer?.(`[Harness session: ${sessionId}]\n`)
        },
        onChunk: (content: string) => {
          config.writer?.(content)
        },
        onToolUse: (toolUse) => {
          if (toolUse.status === 'started' && toolUse.name) {
            const idSuffix = toolUse.id ? ` (${toolUse.id})` : ''
            config.writer?.(`[Tool: ${toolUse.name}${idSuffix}]\n`)
          } else if (
            toolUse.status === 'completed' &&
            toolUse.output &&
            toolUse.output.length > 0
          ) {
            config.writer?.(`[Tool result]\n${toolUse.output}\n`)
          } else if (toolUse.status === 'error' && toolUse.output) {
            config.writer?.(`[Tool error]\n${toolUse.output}\n`)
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
          existingSessionId,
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

    Supported harnesses: claude, codex, gemini, opencode, cursor_agent`,
      schema: z.object({
        command: z
          .string()
          .describe('The prompt/command to send to the harness tool'),
        harness: z
          .enum([
            'claude',
            'codex',
            'gemini',
            'opencode',
            'cursor_agent',
            'agent',
          ])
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
  forkSession,
  harnessModel,
  harnessThinkingEffort,
}: {
  command: string
  projectPath: string
  harnessType: string
  callbacks?: HarnessStreamCallbacks
  abortSignal?: AbortSignal
  existingSessionId?: string
  /** Claude: with --resume, pass --fork-session to branch into a new session id. */
  forkSession?: boolean
  /** Omit or `auto`: no model CLI flag. */
  harnessModel?: string
  /** Omit or `auto`: no thinking/reasoning override flag. */
  harnessThinkingEffort?: string
}): Promise<{
  status: string
  exitCode: number
  content: string
  sessionId?: string
  llmResponse?: LlmHiLikeResponse
  toolUses?: Array<{
    name: string
    id: string
    input: Record<string, unknown>
    output?: string
  }>
}> {
  const harness = harnessType || 'claude'
  const harnessCommand = buildHarnessCommand(harness, command, {
    existingSessionId,
    forkSession,
    model: harnessModel,
    thinkingEffort: harnessThinkingEffort,
  })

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

  const useStructuredStreamHarness =
    harness === 'claude' ||
    harness === 'codex' ||
    harness === 'gemini' ||
    harness === 'cursor_agent' ||
    harness === 'agent' ||
    harness === 'opencode'
  const llmState = useStructuredStreamHarness
    ? createEmptyLlmHiResponse(createPendingHarnessMessageId())
    : null

  let sessionIdCallbackSent = false
  let sawAssistantText = false

  const toolUses: Array<{
    name: string
    id: string
    input: Record<string, unknown>
    output?: string
  }> = []

  const segmentTracker: { currentSegmentMessageId: string | null } = {
    currentSegmentMessageId: null,
  }
  const transcriptAccumulator = { parts: [] as string[] }
  const allToolUsesById = new Map<
    string,
    {
      name: string
      id: string
      input: Record<string, unknown>
      output?: string
    }
  >()

  const codexStreamParser =
    harness === 'codex' ? createCodexStreamParser() : null
  const geminiStreamParser =
    harness === 'gemini' ? createGeminiStreamParser() : null
  const cursorAgentStreamParser =
    harness === 'cursor_agent' || harness === 'agent'
      ? createCursorAgentStreamParser()
      : null

  const ingestJsonLine = async (data: unknown): Promise<void> => {
    if (useStructuredStreamHarness && llmState) {
      let events: ClaudeStreamEvent[] | null = null
      if (harness === 'claude') {
        events = parseClaudeCodeStreamObject(data)
      } else if (harness === 'cursor_agent' || harness === 'agent') {
        events =
          cursorAgentStreamParser?.parseLine(data, {
            priorAssistantPlainText: llmState.content,
          }) ?? null
      } else if (harness === 'codex') {
        events = codexStreamParser?.parseLine(data) ?? null
      } else if (harness === 'opencode') {
        events = parseOpencodeRunStreamObject(data)
      } else if (harness === 'gemini') {
        events = geminiStreamParser?.parseLine(data) ?? null
      }
      if (events !== null) {
        const next = await dispatchClaudeEvents(
          events,
          callbacks,
          llmState,
          {
            sessionIdCallbackSent,
            sawAssistantText,
          },
          segmentTracker,
          transcriptAccumulator
        )
        sessionIdCallbackSent = next.sessionIdCallbackSent
        sawAssistantText = next.sawAssistantText
        const sid = llmState.response_metadata.session_id
        if (typeof sid === 'string') {
          capturedSessionId = sid
        }
        finalContent = llmState.content
        mergeToolUsesFromLlm(allToolUsesById, llmState)
        syncToolUsesFromMap(allToolUsesById, toolUses)
        if (
          events.some((e) => e.kind === 'tool_use' || e.kind === 'tool_result')
        ) {
          callbacks?.onToolCallsUpdated?.(
            llmState.tool_calls.map((tc) => ({
              id: tc.id,
              name: tc.name,
              args: tc.args,
              output: tc.output,
              is_error: tc.is_error,
            }))
          )
        }
        return
      }
      console.log(`[HARNESS] Unhandled ${harness} stream JSON line, skipping`)
      return
    }

    const parsed = parseGenericHarnessMessage(
      data as GenericHarnessMessage,
      callbacks
    )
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
  }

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
          const data: unknown = JSON.parse(line)
          console.log(
            '[HARNESS] Parsed JSON:',
            typeof data === 'object' && data !== null && 'type' in data
              ? (data as { type: string }).type
              : '?'
          )
          await ingestJsonLine(data)
        } catch {
          let recovered: unknown | undefined
          if (harness === 'gemini') {
            const slice = extractFirstBalancedJsonFromLine(line)
            if (slice) {
              try {
                recovered = JSON.parse(slice) as unknown
              } catch {
                recovered = undefined
              }
            }
          }
          if (recovered !== undefined) {
            console.log('[HARNESS] Parsed JSON (embedded in line):', line.slice(0, 80))
            await ingestJsonLine(recovered)
          } else {
            console.log(
              '[HARNESS] Non-JSON line (as chunk):',
              line.slice(0, 200)
            )
            callbacks?.onChunk?.(line)
            finalContent += line
          }
        }
      }
    }

    if (buffer) {
      try {
        const data: unknown = JSON.parse(buffer)
        await ingestJsonLine(data)
      } catch {
        let recovered: unknown | undefined
        if (harness === 'gemini') {
          const slice = extractFirstBalancedJsonFromLine(buffer)
          if (slice) {
            try {
              recovered = JSON.parse(slice) as unknown
            } catch {
              recovered = undefined
            }
          }
        }
        if (recovered !== undefined) {
          await ingestJsonLine(recovered)
        } else {
          finalContent += buffer
        }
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
        forwardHarnessStderrToCallbacks(errorText, callbacks)
      }
    }
  }

  await Promise.all([readStream(), readStderr()])

  exitCode = await process.exited

  if (useStructuredStreamHarness && llmState) {
    mergeToolUsesFromLlm(allToolUsesById, llmState)
    syncToolUsesFromMap(allToolUsesById, toolUses)
  }

  const combinedClaudeContent =
    useStructuredStreamHarness && llmState
      ? [...transcriptAccumulator.parts, llmState.content]
          .map((s) => s.trimEnd())
          .filter((s) => s.length > 0)
          .join('\n\n')
      : finalContent

  const llmResponse = llmState ?? undefined
  if (llmResponse && !llmResponse.response_metadata.created_at) {
    llmResponse.response_metadata.created_at = new Date().toISOString()
  }

  callbacks?.onComplete?.({
    content: combinedClaudeContent,
    exitCode,
    llmResponse,
  })

  return {
    status: exitCode === 0 ? 'success' : 'error',
    exitCode,
    content: combinedClaudeContent,
    sessionId: capturedSessionId,
    llmResponse,
    toolUses,
  }
}

export interface BuildHarnessCommandOptions {
  existingSessionId?: string
  /** Claude only: with --resume, add --fork-session (branched session). */
  forkSession?: boolean
  /** Omit, empty, or `auto`: do not pass model flags. */
  model?: string
  /** Omit, empty, or `auto`: do not pass effort / reasoning flags. */
  thinkingEffort?: string
}

/** Builds the shell command for a harness CLI. Exported for tests. */
export function buildHarnessCommand(
  harness: string,
  command: string,
  options?: string | BuildHarnessCommandOptions
): string {
  const escapedCommand = command.replace(/"/g, '\\"')
  const opts: BuildHarnessCommandOptions =
    typeof options === 'string' || options === undefined
      ? { existingSessionId: typeof options === 'string' ? options : undefined }
      : options

  switch (harness) {
    case 'claude':
      return buildClaudeHarnessCommand(escapedCommand, opts)
    case 'opencode':
      return buildOpencodeHarnessCommand(escapedCommand, opts)
    case 'gemini':
      return buildGeminiHarnessCommand(escapedCommand, opts)
    case 'codex':
      return buildCodexHarnessCommand(escapedCommand, opts)
    case 'agent':
    case 'cursor_agent':
      return buildAgentHarnessCommand(escapedCommand, opts)
    default:
      return buildClaudeHarnessCommand(escapedCommand, opts)
  }
}

/**
 * Claude: `--continue` resumes the latest session in cwd, which breaks multi-chat same repo.
 * `--resume <sessionId>` targets the session we persist on Chat.harnessSessionId.
 * `--fork-session` with `--resume` branches into a new session (matches app "fork chat").
 */
/**
 * Codex: `exec --json` emits JSONL; `exec resume --json` continues `thread_id`
 * from `Chat.harnessSessionId`. `--full-auto` avoids interactive approvals in CI/harness.
 */
function buildCodexHarnessCommand(
  escapedCommand: string,
  options: BuildHarnessCommandOptions = {}
): string {
  const { existingSessionId, model, thinkingEffort } = options
  const parts: string[] = ['codex', 'exec']

  if (!isHarnessSessionAuto(model)) {
    const safeModel = model!.replace(/"/g, '\\"')
    parts.push('-m', `"${safeModel}"`)
  }
  if (!isHarnessSessionAuto(thinkingEffort)) {
    const codexEffort = mapEffortToCodexReasoningEffort(thinkingEffort!)
    parts.push('-c', `model_reasoning_effort=${codexEffort}`)
  }

  if (existingSessionId) {
    const safeId = existingSessionId.replace(/"/g, '\\"')
    parts.push(
      'resume',
      '--json',
      '--full-auto',
      `"${safeId}"`,
      `"${escapedCommand}"`
    )
    return parts.join(' ')
  }

  parts.push('--json', '--full-auto', `"${escapedCommand}"`)
  return parts.join(' ')
}

/**
 * Gemini: `--output-format stream-json` for NDJSON; `--yolo` non-interactive approvals;
 * `-p` / `--prompt` for headless prompt (see doc/gemini-help.md).
 */
function buildGeminiHarnessCommand(
  escapedCommand: string,
  options: BuildHarnessCommandOptions = {}
): string {
  const { existingSessionId, model } = options
  const parts: string[] = [
    'gemini',
    '--yolo',
    '--output-format=stream-json',
  ]
  if (!isHarnessSessionAuto(model)) {
    const safeModel = model!.replace(/"/g, '\\"')
    parts.push('-m', `"${safeModel}"`)
  }
  if (existingSessionId) {
    const safeId = existingSessionId.replace(/"/g, '\\"')
    parts.push('-r', `"${safeId}"`)
  }
  parts.push('--prompt', `"${escapedCommand}"`)
  return parts.join(' ')
}

function buildOpencodeHarnessCommand(
  escapedCommand: string,
  options: BuildHarnessCommandOptions = {}
): string {
  const { existingSessionId, forkSession, model, thinkingEffort } = options
  // `--auto` approves permission requests that are not explicitly denied in the
  // OpenCode config (like --yolo / --full-auto for the other harnesses).
  const parts: string[] = [
    'opencode',
    'run',
    '--format=json',
    '--thinking',
    '--auto',
  ]
  if (!isHarnessSessionAuto(model)) {
    // OpenCode v2.6+ takes the variant in the model reference (`provider/model#variant`);
    // `--variant` was removed. With model "auto" there is nothing to attach it to.
    const modelRef = isHarnessSessionAuto(thinkingEffort)
      ? model!
      : `${model!.split('#')[0]}#${thinkingEffort!}`
    const safeModel = modelRef.replace(/"/g, '\\"')
    parts.push('-m', `"${safeModel}"`)
  }
  if (existingSessionId) {
    const safeId = existingSessionId.replace(/"/g, '\\"')
    parts.push('-s', `"${safeId}"`)
    if (forkSession) {
      parts.push('--fork')
    }
  }
  parts.push(`"${escapedCommand}"`)
  return parts.join(' ')
}

function buildAgentHarnessCommand(
  escapedCommand: string,
  options: BuildHarnessCommandOptions = {}
): string {
  const { existingSessionId, forkSession, model } = options
  const parts: string[] = [
    'agent',
    '--print',
    '--output-format=stream-json',
    '--stream-partial-output',
    '--yolo',
    '--trust',
  ]
  if (!isHarnessSessionAuto(model)) {
    const safeModel = model!.replace(/"/g, '\\"')
    parts.push('--model', `"${safeModel}"`)
  }
  // Cursor has no fork-session: branching uses a new agent session (see doc/cursor-agent-help.md).
  if (existingSessionId && !forkSession) {
    const safeId = existingSessionId.replace(/"/g, '\\"')
    parts.push('--resume', `"${safeId}"`)
  }
  parts.push(`"${escapedCommand}"`)
  return parts.join(' ')
}

function buildClaudeHarnessCommand(
  escapedCommand: string,
  options: BuildHarnessCommandOptions = {}
): string {
  const { existingSessionId, forkSession, model, thinkingEffort } = options
  const parts = [
    'claude',
    '--dangerously-skip-permissions',
    '--verbose',
    '--print',
    '--output-format=stream-json',
  ]
  if (!isHarnessSessionAuto(model)) {
    const safeModel = model!.replace(/"/g, '\\"')
    parts.push('--model', `"${safeModel}"`)
  }
  if (!isHarnessSessionAuto(thinkingEffort)) {
    parts.push('--effort', thinkingEffort!)
  }
  if (existingSessionId) {
    const safeId = existingSessionId.replace(/"/g, '\\"')
    parts.push('--resume', `"${safeId}"`)
    if (forkSession) {
      parts.push('--fork-session')
    }
  }
  parts.push(`"${escapedCommand}"`)
  return parts.join(' ')
}
