'use client'

import type { ComponentProps, ReactNode } from 'react'
import {
  PromptInputTextarea,
  usePromptInput,
} from '@/components/prompt-kit/prompt-input'
import { useProjectFileList } from '@/context/chat-sidebar'
import { useAtFileAutocomplete } from '@/hooks/use-at-file-autocomplete'
import { matchIndicesToRanges } from '@/lib/fuzzy-file-path'
import { cn } from '@/lib/utils'
import { FileSearch, FileIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type AtFileAutocompleteTextareaProps = {
  projectId: string | undefined
} & ComponentProps<typeof PromptInputTextarea>

function FuzzyPathLabel({
  path,
  matchIndices,
}: {
  path: string
  matchIndices: readonly number[]
}): ReactNode {
  const ranges = matchIndicesToRanges(matchIndices)
  if (ranges.length === 0) {
    return <span className="truncate text-xs">{path}</span>
  }
  const parts: ReactNode[] = []
  let cursor = 0
  let key = 0
  for (const { start, end } of ranges) {
    if (cursor < start) {
      parts.push(
        <span key={key} className="text-muted-foreground text-xs">
          {path.slice(cursor, start)}
        </span>
      )
      key++
    }
    parts.push(
      <span
        key={key}
        className="bg-primary/18 text-foreground rounded px-0.5 font-medium text-xs"
      >
        {path.slice(start, end + 1)}
      </span>
    )
    key++
    cursor = end + 1
  }
  if (cursor < path.length) {
    parts.push(
      <span key={key} className="text-muted-foreground text-xs">
        {path.slice(cursor)}
      </span>
    )
  }
  return (
    <span className="min-w-0 flex-1 truncate font-mono text-xs leading-snug">
      {parts}
    </span>
  )
}

/**
 * Prompt textarea with `@` triggers a project file path picker (tags paths for the LLM).
 */
export function AtFileAutocompleteTextarea({
  projectId,
  className,
  onKeyDown,
  onSelect,
  onClick,
  ...props
}: AtFileAutocompleteTextareaProps) {
  const { value, setValue, textareaRef } = usePromptInput()
  const fileList = useProjectFileList(projectId)
  const paths = fileList?.paths ?? []

  const ac = useAtFileAutocomplete(paths, { value, setValue, textareaRef })
  const listRef = useRef<HTMLDivElement>(null)

  const [portalReady, setPortalReady] = useState(false)
  useEffect(() => {
    setPortalReady(true)
  }, [])

  useEffect(() => {
    if (!ac.menuOpen) {
      return
    }
    const onReposition = () => ac.refreshMentionState()
    window.addEventListener('resize', onReposition)
    window.addEventListener('scroll', onReposition, true)
    return () => {
      window.removeEventListener('resize', onReposition)
      window.removeEventListener('scroll', onReposition, true)
    }
  }, [ac.menuOpen, ac.refreshMentionState])

  useLayoutEffect(() => {
    if (!ac.menuOpen || ac.filteredMatches.length === 0) {
      return
    }
    const root = listRef.current
    if (!root) {
      return
    }
    const active = root.querySelector<HTMLElement>(
      '[data-at-file-active="true"]'
    )
    active?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [ac.highlightIndex, ac.menuOpen, ac.filteredMatches.length])

  const list = (
    <div
      role="listbox"
      aria-label="Project files"
      className="bg-popover text-popover-foreground border-border flex min-h-0 origin-bottom flex-col overflow-hidden rounded-xl border shadow-lg ring-1 ring-black/5 animate-in fade-in-0 zoom-in-95 duration-100 dark:ring-white/10"
      style={ac.popoverStyle}
    >
      <div className="border-border/80 flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2">
        <div className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium tracking-tight">
          <FileSearch className="size-3.5 opacity-70" aria-hidden />
          <span>Project files</span>
        </div>
        {ac.query ? (
          <span
            className="text-muted-foreground max-w-[200px] truncate font-mono text-[11px] opacity-90"
            title={ac.query}
          >
            {ac.query}
          </span>
        ) : null}
      </div>

      <div
        ref={listRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5"
      >
        {ac.filteredMatches.length === 0 ? (
          <div className="text-muted-foreground px-3 py-8 text-center text-xs">
            <p>No matching files</p>
            <p className="mt-1 text-xs opacity-80">
              Type letters from the path; they do not need to be adjacent.
            </p>
          </div>
        ) : (
          ac.filteredMatches.map((match, i) => (
            <button
              key={match.path}
              type="button"
              role="option"
              aria-selected={i === ac.highlightIndex}
              data-at-file-active={i === ac.highlightIndex ? 'true' : undefined}
              className={cn(
                'hover:bg-accent/70 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition-colors',
                i === ac.highlightIndex &&
                  'bg-accent text-accent-foreground ring-primary/25 ring-1'
              )}
              onMouseEnter={() => ac.setHighlight(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => ac.selectPath(match.path)}
            >
              <FileIcon
                className={cn(
                  'size-3.5 shrink-0',
                  i === ac.highlightIndex
                    ? 'text-accent-foreground/80'
                    : 'text-muted-foreground'
                )}
                aria-hidden
              />
              <FuzzyPathLabel
                path={match.path}
                matchIndices={match.matchIndices}
              />
            </button>
          ))
        )}
      </div>

      {ac.filteredMatches.length > 0 ? (
        <div className="border-border/80 text-muted-foreground shrink-0 border-t px-3 py-1.5 text-[10px] tracking-wide">
          <span className="opacity-90">↑↓</span> move ·{' '}
          <span className="opacity-90">Enter</span> /{' '}
          <span className="opacity-90">Tab</span> tag ·{' '}
          <span className="opacity-90">Esc</span> close
        </div>
      ) : null}
    </div>
  )

  return (
    <>
      <PromptInputTextarea
        {...props}
        className={className}
        onKeyDown={(e) => {
          ac.onTextareaKeyDown(e)
          onKeyDown?.(e)
        }}
        onSelect={(e) => {
          ac.refreshMentionState()
          onSelect?.(e)
        }}
        onClick={(e) => {
          ac.refreshMentionState()
          onClick?.(e)
        }}
      />
      {portalReady && ac.menuOpen && createPortal(list, document.body)}
    </>
  )
}
