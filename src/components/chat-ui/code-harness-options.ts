import { CodeHarness } from '@/context/chat-session'
import claudecodeIcon from '@/assets/claudecode.svg'
import codexIcon from '@/assets/codex.svg'
import geminiIcon from '@/assets/gemini.svg'
import opencodeIcon from '@/assets/opencode.svg'
import cursorIcon from '@/assets/cursor.svg'

export const CODE_HARNESS_OPTIONS: Record<
  CodeHarness,
  { id: CodeHarness; name: string; description?: string; iconUrl?: string }
> = {
  [CodeHarness.CLAUDE]: {
    id: CodeHarness.CLAUDE,
    name: 'Claude',
    description: 'Anthropic Claude code for coding',
    iconUrl: claudecodeIcon,
  },
  [CodeHarness.CODEX]: {
    id: CodeHarness.CODEX,
    name: 'Codex',
    description: 'OpenAI Codex for coding',
    iconUrl: codexIcon,
  },
  [CodeHarness.GEMINI]: {
    id: CodeHarness.GEMINI,
    name: 'Gemini',
    description: 'Google Gemini cli for coding',
    iconUrl: geminiIcon,
  },
  [CodeHarness.OPENCODE]: {
    id: CodeHarness.OPENCODE,
    name: 'OpenCode',
    description: 'OpenCode for coding',
    iconUrl: opencodeIcon,
  },
  [CodeHarness.CURSOR_AGENT]: {
    id: CodeHarness.CURSOR_AGENT,
    name: 'Agent',
    description: 'Cursor agent cli for coding',
    iconUrl: cursorIcon,
  },
}

/** Resolves bundled icon URL for a harness key (e.g. chat `codeHarness`). */
export function getCodeHarnessIconUrl(
  harnessKey: string | undefined | null
): string | undefined {
  if (harnessKey == null || harnessKey === '') {
    return undefined
  }
  return CODE_HARNESS_OPTIONS[harnessKey as CodeHarness]?.iconUrl
}

/** Logos that are dark fills; invert in dark mode so they stay visible. */
export function harnessIconInvertInDarkMode(
  harnessKey: string | undefined | null
): boolean {
  if (harnessKey == null || harnessKey === '') {
    return false
  }
  return (
    harnessKey === CodeHarness.OPENCODE ||
    harnessKey === CodeHarness.CURSOR_AGENT
  )
}
