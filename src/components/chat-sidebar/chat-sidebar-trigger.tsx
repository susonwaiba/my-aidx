import { Button } from '@/components/ui/button'
import { SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { Link } from '@tanstack/react-router'
import { MessageCirclePlusIcon, SearchIcon } from 'lucide-react'

export function ChatSidebarTrigger() {
  const { selectedProject } = useChatSidebarContext()
  const { state: sidebarState, isMobile } = useSidebar()

  if (sidebarState === 'expanded' && !isMobile) {
    return null
  }

  return (
    <>
      <SidebarTrigger
        className="h-9 w-9 cursor-pointer"
        size="icon"
        title="Toggle sidebar"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title="Search"
        className="cursor-pointer"
        asChild
      >
        <Link to="/search">
          <SearchIcon className="w-4 h-4" />
        </Link>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title="New chat"
        className="cursor-pointer"
        asChild
      >
        <Link to={selectedProject ? `/p/${selectedProject.id}` : `/`}>
          <MessageCirclePlusIcon className="w-4 h-4" />
        </Link>
      </Button>
    </>
  )
}
