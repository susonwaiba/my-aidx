import type { FuzzyPathRank } from '@/lib/fuzzy-file-path'
import { filterAtQueryVisiblePaths, rankProjectPaths } from '@/lib/fuzzy-file-path'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties, KeyboardEvent, RefObject } from 'react'

const PATH_FRAGMENT = /^[\w./+-]*$/
const DEFAULT_MAX_ITEMS = 50

/** Gap between popover bottom edge and top edge of textarea (popover opens upward). */
const POPOVER_GAP_PX = 8
const VIEWPORT_EDGE_MARGIN_PX = 8
/** ~max-h-72 / 18rem cap; actual height also limited by space above the field. */
const POPOVER_MAX_HEIGHT_PX = 288

export type AtFileMentionState = {
  menuOpen: boolean
  atIndex: number | null
  query: string
  highlightIndex: number
  filteredMatches: FuzzyPathRank[]
  popoverStyle: CSSProperties
}

function parseMentionAtCaret(
  value: string,
  caret: number
): { atIndex: number; query: string } | null {
  const before = value.slice(0, caret)
  const atIndex = before.lastIndexOf('@')
  if (atIndex === -1) {
    return null
  }
  const fragment = before.slice(atIndex + 1)
  if (fragment.includes('\n')) {
    return null
  }
  if (fragment.length > 0 && !PATH_FRAGMENT.test(fragment)) {
    return null
  }
  return { atIndex, query: fragment }
}

export function useAtFileAutocomplete(
  paths: readonly string[],
  options: {
    value: string
    setValue: (next: string) => void
    textareaRef: RefObject<HTMLTextAreaElement | null>
    maxItems?: number
  }
): AtFileMentionState & {
  onTextareaKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void
  refreshMentionState: () => void
  setHighlight: (index: number) => void
  selectPath: (path: string) => void
  closeMenu: () => void
} {
  const { value, setValue, textareaRef, maxItems = DEFAULT_MAX_ITEMS } = options

  const [menuOpen, setMenuOpen] = useState(false)
  const [atIndex, setAtIndex] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [highlightIndex, setHighlightIndex] = useState(0)
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>({})

  const visiblePaths = useMemo(
    () => filterAtQueryVisiblePaths(paths, query),
    [paths, query]
  )

  const filteredMatches = useMemo(
    () => rankProjectPaths(visiblePaths, query, maxItems),
    [visiblePaths, query, maxItems]
  )

  const updateAnchorPosition = useCallback(() => {
    const el = textareaRef.current
    if (!el) {
      return
    }
    const rect = el.getBoundingClientRect()
    const viewportH = window.innerHeight
    const viewportW = window.innerWidth
    const spaceAbove =
      rect.top - POPOVER_GAP_PX - VIEWPORT_EDGE_MARGIN_PX
    const maxHeight = Math.min(
      POPOVER_MAX_HEIGHT_PX,
      Math.max(0, spaceAbove)
    )

    const width = Math.min(Math.max(rect.width, 300), 440)
    let left = rect.left
    if (left + width > viewportW - VIEWPORT_EDGE_MARGIN_PX) {
      left = Math.max(
        VIEWPORT_EDGE_MARGIN_PX,
        viewportW - VIEWPORT_EDGE_MARGIN_PX - width
      )
    }

    setPopoverStyle({
      position: 'fixed',
      top: 'auto',
      bottom: viewportH - rect.top + POPOVER_GAP_PX,
      left,
      width,
      maxHeight: maxHeight > 0 ? maxHeight : POPOVER_MAX_HEIGHT_PX,
      zIndex: 50,
    })
  }, [textareaRef])

  const setHighlight = useCallback((index: number) => {
    setHighlightIndex(index)
  }, [])

  const closeMenu = useCallback(() => {
    setMenuOpen(false)
    setAtIndex(null)
    setQuery('')
    setHighlightIndex(0)
  }, [])

  const refreshMentionState = useCallback(() => {
    const el = textareaRef.current
    if (!el || paths.length === 0) {
      closeMenu()
      return
    }
    const caret = el.selectionStart ?? value.length
    const parsed = parseMentionAtCaret(value, caret)
    if (!parsed) {
      closeMenu()
      return
    }
    const visible = filterAtQueryVisiblePaths(paths, parsed.query)
    const nextFiltered = rankProjectPaths(visible, parsed.query, maxItems)
    setAtIndex(parsed.atIndex)
    setQuery(parsed.query)
    setMenuOpen(true)
    setHighlightIndex((prev) =>
      nextFiltered.length === 0 ? 0 : Math.min(prev, nextFiltered.length - 1)
    )
    updateAnchorPosition()
  }, [textareaRef, value, paths, maxItems, closeMenu, updateAnchorPosition])

  useEffect(() => {
    refreshMentionState()
  }, [value, paths, refreshMentionState])

  const selectPath = useCallback(
    (path: string) => {
      const el = textareaRef.current
      if (!el || atIndex === null) {
        return
      }
      const caret = el.selectionStart ?? value.length
      const before = value.slice(0, atIndex)
      const after = value.slice(caret)
      const tagged = `@${path} `
      setValue(before + tagged + after)
      closeMenu()
      const pos = before.length + tagged.length
      requestAnimationFrame(() => {
        el.focus()
        el.setSelectionRange(pos, pos)
      })
    },
    [atIndex, closeMenu, setValue, textareaRef, value]
  )

  const onTextareaKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (!menuOpen) {
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        closeMenu()
        return
      }
      if (filteredMatches.length === 0) {
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setHighlightIndex((i) => (i + 1) % filteredMatches.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setHighlightIndex(
          (i) => (i - 1 + filteredMatches.length) % filteredMatches.length
        )
        return
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        const match = filteredMatches[highlightIndex]
        if (match) {
          selectPath(match.path)
        }
        return
      }
      if (e.key === 'Tab') {
        e.preventDefault()
        const match = filteredMatches[highlightIndex]
        if (match) {
          selectPath(match.path)
        } else {
          closeMenu()
        }
      }
    },
    [menuOpen, filteredMatches, highlightIndex, selectPath, closeMenu]
  )

  return {
    menuOpen,
    atIndex,
    query,
    highlightIndex,
    filteredMatches,
    popoverStyle,
    onTextareaKeyDown,
    refreshMentionState,
    setHighlight,
    selectPath,
    closeMenu,
  }
}
