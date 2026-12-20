import { CodeHarness } from '@/context/app'
import type { Chat } from '@prisma/client'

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

/**
 * True when the chat already has a persisted harness and/or harness CLI session;
 * the harness must not be switched in the UI (`harnessSessionId` is only valid for that CLI).
 */
export function isChatHarnessLocked(
  chat: Pick<Chat, 'codeHarness' | 'harnessSessionId'> | null | undefined
): boolean {
  if (!chat) {
    return false
  }
  if (coerceCodeHarnessId(chat.codeHarness) != null) {
    return true
  }
  const sid = chat.harnessSessionId
  return typeof sid === 'string' && sid !== ''
}

/** Prefer the chat's stored harness when present so the UI matches resume/session state. */
export function effectiveCodeHarnessForChat(
  chat: Pick<Chat, 'codeHarness'> | null | undefined,
  configHarness: CodeHarness | undefined
): CodeHarness {
  const fromChat = coerceCodeHarnessId(chat?.codeHarness)
  if (fromChat != null) {
    return fromChat as CodeHarness
  }
  return configHarness ?? CodeHarness.CLAUDE
}

/** Sentinel: omit CLI model flags; harness uses its configured default. */
export const CODE_HARNESS_SESSION_MODEL_AUTO = 'auto'

/**
 * The selected harness model (a Model row id) if it belongs to `harness`, else undefined
 * (auto). Stops a model picked for one harness being shown or sent for another, e.g.
 * after switching harness or opening a chat that uses a different harness.
 */
export function harnessModelForHarness(
  selected: string | undefined,
  models: ReadonlyArray<{ id: string; harness?: string | null }>,
  harness: CodeHarness
): string | undefined {
  if (isHarnessSessionAuto(selected)) {
    return undefined
  }
  return models.some((m) => m.id === selected && m.harness === harness)
    ? selected
    : undefined
}

/** Sentinel: omit effort / reasoning override flags. */
export const CODE_HARNESS_SESSION_EFFORT_AUTO = 'auto'

export function isHarnessSessionAuto(
  value: string | undefined | null
): boolean {
  return (
    value == null || value === '' || value === CODE_HARNESS_SESSION_MODEL_AUTO
  )
}

export interface CodeHarnessModelOption {
  id: string
  label: string
  description?: string
}

const QWEN_CUSTOM: CodeHarnessModelOption = {
  id: 'qwen3.5:9b',
  label: 'qwen3.5:9b',
  description: 'Custom local model',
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
      return [
        {
          id: 'opencode/big-pickle',
          label: 'big-pickle',
          description: 'OpenCode',
        },
        {
          id: 'opencode/minimax-m2.5-free',
          label: 'minimax-m2.5-free',
          description: 'OpenCode',
        },
        {
          id: 'opencode/hy3-preview-free',
          label: 'hy3-preview-free',
          description: 'OpenCode',
        },
        {
          id: 'opencode/nemotron-3-super-free',
          label: 'nemotron-3-super-free',
          description: 'OpenCode',
        },
        {
          id: 'nvidia/openai/gpt-oss-120b',
          label: 'gpt-oss-120b',
          description: 'Nvidia free',
        },
        {
          id: 'nvidia/qwen/qwen3.5-122b-a10b',
          label: 'qwen3.5-122b-a10b',
          description: 'Nvidia free',
        },
        {
          id: 'nvidia/minimaxai/minimax-m2.7',
          label: 'minimax-m2.7',
          description: 'Nvidia free',
        },
        {
          id: 'nvidia/z-ai/glm4.7',
          label: 'glm4.7',
          description: 'Nvidia free',
        },
        {
          id: 'nvidia/deepseek-ai/deepseek-v3.2',
          label: 'deepseek-v3.2',
          description: 'Nvidia free',
        },
        {
          id: 'nvidia/moonshotai/kimi-k2-instruct',
          label: 'kimi-k2-instruct',
          description: 'Nvidia free',
        },
        {
          id: 'ollama/qwen3.5:9b',
          label: 'qwen3.5:9b',
          description: 'Ollama local',
        },
      ]
    case CodeHarness.CURSOR_AGENT:
      return [
        { id: 'composer-2-fast', label: 'Composer 2 Fast  (current, default)' },
        { id: 'composer-2', label: 'omposer 2' },
        { id: 'composer-1.5', label: 'omposer 1.5' },
        { id: 'gpt-5.3-codex-low', label: 'GPT-5.3 Codex Low' },
        { id: 'gpt-5.3-codex-low-fast', label: 'GPT-5.3 Codex Low Fast' },
        { id: 'gpt-5.3-codex', label: 'GPT-5.3 Codex' },
        { id: 'gpt-5.3-codex-fast', label: 'GPT-5.3 Codex Fast' },
        { id: 'gpt-5.3-codex-high', label: 'GPT-5.3 Codex High' },
        { id: 'gpt-5.3-codex-high-fast', label: 'GPT-5.3 Codex High Fast' },
        { id: 'gpt-5.3-codex-xhigh', label: 'GPT-5.3 Codex Extra High' },
        {
          id: 'gpt-5.3-codex-xhigh-fast',
          label: 'GPT-5.3 Codex Extra High Fast',
        },
        { id: 'gpt-5.2', label: 'PT-5.2' },
        {
          id: 'gpt-5.3-codex-spark-preview-low',
          label: 'GPT-5.3 Codex Spark Low',
        },
        { id: 'gpt-5.3-codex-spark-preview', label: 'GPT-5.3 Codex Spark' },
        {
          id: 'gpt-5.3-codex-spark-preview-high',
          label: 'GPT-5.3 Codex Spark High',
        },
        {
          id: 'gpt-5.3-codex-spark-preview-xhigh',
          label: 'GPT-5.3 Codex Spark Extra High',
        },
        { id: 'gpt-5.2-codex-low', label: 'GPT-5.2 Codex Low' },
        { id: 'gpt-5.2-codex-low-fast', label: 'GPT-5.2 Codex Low Fast' },
        { id: 'gpt-5.2-codex', label: 'GPT-5.2 Codex' },
        { id: 'gpt-5.2-codex-fast', label: 'GPT-5.2 Codex Fast' },
        { id: 'gpt-5.2-codex-high', label: 'GPT-5.2 Codex High' },
        { id: 'gpt-5.2-codex-high-fast', label: 'GPT-5.2 Codex High Fast' },
        { id: 'gpt-5.2-codex-xhigh', label: 'GPT-5.2 Codex Extra High' },
        {
          id: 'gpt-5.2-codex-xhigh-fast',
          label: 'GPT-5.2 Codex Extra High Fast',
        },
        { id: 'gpt-5.1-codex-max-low', label: 'GPT-5.1 Codex Max Low' },
        {
          id: 'gpt-5.1-codex-max-low-fast',
          label: 'GPT-5.1 Codex Max Low Fast',
        },
        { id: 'gpt-5.1-codex-max-medium', label: 'GPT-5.1 Codex Max' },
        {
          id: 'gpt-5.1-codex-max-medium-fast',
          label: 'GPT-5.1 Codex Max Medium Fast',
        },
        { id: 'gpt-5.1-codex-max-high', label: 'GPT-5.1 Codex Max High' },
        {
          id: 'gpt-5.1-codex-max-high-fast',
          label: 'GPT-5.1 Codex Max High Fast',
        },
        {
          id: 'gpt-5.1-codex-max-xhigh',
          label: 'GPT-5.1 Codex Max Extra High',
        },
        {
          id: 'gpt-5.1-codex-max-xhigh-fast',
          label: 'GPT-5.1 Codex Max Extra High Fast',
        },
        { id: 'gpt-5.4-high', label: 'GPT-5.4 1M High' },
        { id: 'gpt-5.4-high-fast', label: 'GPT-5.4 High Fast' },
        { id: 'gpt-5.4-xhigh-fast', label: 'GPT-5.4 Extra High Fast' },
        { id: 'claude-4.6-opus-high-thinking', label: 'Opus 4.6 1M Thinking' },
        { id: 'gpt-5.4-low', label: 'GPT-5.4 1M Low' },
        { id: 'gpt-5.4-medium', label: 'GPT-5.4 1M' },
        { id: 'gpt-5.4-medium-fast', label: 'GPT-5.4 Fast' },
        { id: 'gpt-5.4-xhigh', label: 'GPT-5.4 1M Extra High' },
        { id: 'claude-4.6-sonnet-medium', label: 'Sonnet 4.6 1M' },
        {
          id: 'claude-4.6-sonnet-medium-thinking',
          label: 'Sonnet 4.6 1M Thinking',
        },
        { id: 'claude-4.6-opus-high', label: 'Opus 4.6 1M' },
        { id: 'claude-4.6-opus-max', label: 'Opus 4.6 1M Max' },
        {
          id: 'claude-4.6-opus-max-thinking',
          label: 'Opus 4.6 1M Max Thinking',
        },
        { id: 'claude-4.5-opus-high', label: 'Opus 4.5' },
        { id: 'claude-4.5-opus-high-thinking', label: 'Opus 4.5 Thinking' },
        { id: 'gpt-5.2-low', label: 'GPT-5.2 Low' },
        { id: 'gpt-5.2-low-fast', label: 'GPT-5.2 Low Fast' },
        { id: 'gpt-5.2-fast', label: 'GPT-5.2 Fast' },
        { id: 'gpt-5.2-high', label: 'GPT-5.2 High' },
        { id: 'gpt-5.2-high-fast', label: 'GPT-5.2 High Fast' },
        { id: 'gpt-5.2-xhigh', label: 'GPT-5.2 Extra High' },
        { id: 'gpt-5.2-xhigh-fast', label: 'GPT-5.2 Extra High Fast' },
        { id: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro' },
        { id: 'gpt-5.4-mini-none', label: 'GPT-5.4 Mini None' },
        { id: 'gpt-5.4-mini-low', label: 'GPT-5.4 Mini Low' },
        { id: 'gpt-5.4-mini-medium', label: 'GPT-5.4 Mini' },
        { id: 'gpt-5.4-mini-high', label: 'GPT-5.4 Mini High' },
        { id: 'gpt-5.4-mini-xhigh', label: 'GPT-5.4 Mini Extra High' },
        { id: 'gpt-5.4-nano-none', label: 'GPT-5.4 Nano None' },
        { id: 'gpt-5.4-nano-low', label: 'GPT-5.4 Nano Low' },
        { id: 'gpt-5.4-nano-medium', label: 'GPT-5.4 Nano' },
        { id: 'gpt-5.4-nano-high', label: 'GPT-5.4 Nano High' },
        { id: 'gpt-5.4-nano-xhigh', label: 'GPT-5.4 Nano Extra High' },
        { id: 'grok-4-20', label: 'rok 4.20' },
        { id: 'grok-4-20-thinking', label: 'Grok 4.20 Thinking' },
        { id: 'claude-4.5-sonnet', label: 'Sonnet 4.5 1M' },
        { id: 'claude-4.5-sonnet-thinking', label: 'Sonnet 4.5 1M Thinking' },
        { id: 'gpt-5.1-low', label: 'GPT-5.1 Low' },
        { id: 'gpt-5.1', label: 'PT-5.1' },
        { id: 'gpt-5.1-high', label: 'GPT-5.1 High' },
        { id: 'gemini-3-flash', label: 'Gemini 3 Flash' },
        { id: 'gpt-5.1-codex-mini-low', label: 'GPT-5.1 Codex Mini Low' },
        { id: 'gpt-5.1-codex-mini', label: 'GPT-5.1 Codex Mini' },
        { id: 'gpt-5.1-codex-mini-high', label: 'GPT-5.1 Codex Mini High' },
        { id: 'claude-4-sonnet', label: 'Sonnet 4' },
        { id: 'claude-4-sonnet-1m', label: 'Sonnet 4 1M' },
        { id: 'claude-4-sonnet-thinking', label: 'Sonnet 4 Thinking' },
        { id: 'claude-4-sonnet-1m-thinking', label: 'Sonnet 4 1M Thinking' },
        { id: 'gpt-5-mini', label: 'GPT-5 Mini' },
        { id: 'kimi-k2.5', label: 'imi K2.5' },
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
    harness === CodeHarness.GEMINI ||
    harness === CodeHarness.OPENCODE ||
    harness === CodeHarness.CURSOR_AGENT
  )
}

/** Map UI effort to Codex `model_reasoning_effort` (TOML / -c). */
export function mapEffortToCodexReasoningEffort(effort: string): string {
  if (effort === 'max') {
    return 'xhigh'
  }
  return effort
}
