import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { CodeHarness } from '@/context/chat-session'
import {
  getCodeHarnessIconUrl,
  harnessIconInvertInDarkMode,
} from '@/components/chat-ui/code-harness-options'

export interface CodeHarnessIconProps {
  /** Harness id string (e.g. `claude`, `opencode`) */
  harnessId: CodeHarness | string | undefined | null
  className?: string
}

/**
 * Renders a harness logo. OpenCode and Cursor SVGs are dark; they are inverted in dark mode.
 */
export function CodeHarnessIcon({
  harnessId,
  className,
}: CodeHarnessIconProps): ReactNode {
  const url = getCodeHarnessIconUrl(harnessId ?? undefined)
  if (url == null) {
    return null
  }

  return (
    <img
      src={url}
      alt=""
      className={cn(
        'shrink-0',
        harnessIconInvertInDarkMode(harnessId ?? undefined) &&
          'dark:invert',
        className
      )}
    />
  )
}
