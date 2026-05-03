import { ReactElement, useEffect } from 'react'
import { Outlet } from '@tanstack/react-router'
import { GlobalSearchProvider, useGlobalSearch } from '@/components/global-search/global-search-context'
import { GlobalSearch } from '@/components/global-search/global-search'

function KeyboardShortcutHandler() {
  const { toggle } = useGlobalSearch()

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        toggle()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [toggle])

  return null
}

export type RootLayoutProps = {
  children?: ReactElement | ReactElement[]
}

export function RootLayout(props: RootLayoutProps) {
  return (
    <GlobalSearchProvider>
      <KeyboardShortcutHandler />
      <GlobalSearch />
      {props?.children}
      <Outlet />
    </GlobalSearchProvider>
  )
}
