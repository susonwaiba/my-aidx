import { Button } from '@/components/ui/button'
import { SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { Link } from '@tanstack/react-router'
import { PenBoxIcon, SearchIcon } from 'lucide-react'

export function ChatSidebarTrigger() {
  const { state: sidebarState, isMobile } = useSidebar()

  if (sidebarState === 'expanded' && !isMobile) {
    return null
  }

  return (
    <>
      <SidebarTrigger className="h-9 w-9" size="icon" title="Toggle sidebar" />
      <Link to="/search">
        <Button type="button" variant="ghost" size="icon" title="Search">
          <SearchIcon className="w-4 h-4" />
        </Button>
      </Link>
      <Link to="/">
        <Button type="button" variant="ghost" size="icon" title="New chat">
          <PenBoxIcon className="w-4 h-4" />
        </Button>
      </Link>
    </>
  )
}
