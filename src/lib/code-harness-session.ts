import { CodeHarness } from '@/context/chat-session'

const CODE_HARNESS_IDS = new Set<string>(Object.values(CodeHarness))

/**
 * Returns a valid `Chat.codeHarness` string from websocket/API config, or undefined.
 */
export function coerceCodeHarnessId(value: unknown): string | undefined {
  if (typeof value !== 'string' || value === '') {
    return undefined
  }
  return CODE_HARNESS_IDS.has(value) ? value : undefined
}

/** Sentinel: omit CLI model flags; harness uses its configured default. */
export const CODE_HARNESS_SESSION_MODEL_AUTO = 'auto'

/** Sentinel: omit effort / reasoning override flags. */
export const CODE_HARNESS_SESSION_EFFORT_AUTO = 'auto'

export function isHarnessSessionAuto(
  value: string | undefined | null
): boolean {
  return value == null || value === '' || value === CODE_HARNESS_SESSION_MODEL_AUTO
}

export interface CodeHarnessModelOption {
  id: string
  label: string
  description?: string
}

const QWEN_CUSTOM: CodeHarnessModelOption = {
  id: 'qwen3.5:9b',
  label: 'qwen3.5:9b',
  description: 'Custom model id (see harness --help / config)',
}

/**
 * Preset model ids for CLI flags (see doc/console-model-choice.md).
 * Auto is handled separately in the UI (no flag).
 */
export function getCodeHarnessModelOptions(
  harness: CodeHarness
): CodeHarnessModelOption[] {
  switch (harness) {
    case CodeHarness.CLAUDE:
      return [
        {
          id: 'sonnet',
          label: 'Sonnet',
          description: 'Alias for latest Sonnet',
        },
        { id: 'opus', label: 'Opus', description: 'Most capable' },
        { id: 'haiku', label: 'Haiku', description: 'Fastest' },
        QWEN_CUSTOM,
      ]
    case CodeHarness.CODEX:
      return [
        {
          id: 'gpt-5.3-codex',
          label: 'gpt-5.3-codex',
          description: 'Default frontier agentic',
        },
        { id: 'gpt-5.4', label: 'gpt-5.4' },
        { id: 'gpt-5.2-codex', label: 'gpt-5.2-codex' },
        { id: 'gpt-5.1-codex-max', label: 'gpt-5.1-codex-max' },
        { id: 'gpt-5.2', label: 'gpt-5.2' },
        { id: 'gpt-5.1-codex-mini', label: 'gpt-5.1-codex-mini' },
        QWEN_CUSTOM,
      ]
    case CodeHarness.GEMINI:
      return [
        { id: 'gemini-3-flash-preview', label: 'gemini-3-flash-preview' },
        {
          id: 'gemini-3.1-flash-lite-preview',
          label: 'gemini-3.1-flash-lite-preview',
        },
        { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash' },
        { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite' },
        QWEN_CUSTOM,
      ]
    case CodeHarness.OPENCODE:
      return [QWEN_CUSTOM]
    case CodeHarness.AGENT:
      return [
        { id: 'gpt-5', label: 'gpt-5' },
        { id: 'sonnet-4', label: 'sonnet-4' },
        { id: 'sonnet-4-thinking', label: 'sonnet-4-thinking' },
        QWEN_CUSTOM,
      ]
  }
}

export const CODE_HARNESS_THINKING_EFFORT_OPTIONS: ReadonlyArray<{
  id: string
  label: string
}> = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
  { id: 'max', label: 'Max' },
]

/** Harnesses where we pass a concrete CLI effort / reasoning override. */
export function harnessSupportsThinkingEffort(harness: CodeHarness): boolean {
  return (
    harness === CodeHarness.CLAUDE ||
    harness === CodeHarness.CODEX ||
    harness === CodeHarness.OPENCODE
  )
}

/** Map UI effort to Codex `model_reasoning_effort` (TOML / -c). */
export function mapEffortToCodexReasoningEffort(effort: string): string {
  if (effort === 'max') {
    return 'xhigh'
  }
  return effort
}
