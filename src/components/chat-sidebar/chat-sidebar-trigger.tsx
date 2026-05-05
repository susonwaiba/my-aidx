import { Button } from '@/components/ui/button'
import { SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { Link, useNavigate } from '@tanstack/react-router'
import { MessageCirclePlusIcon, SearchIcon } from 'lucide-react'
import { useGlobalSearch } from '@/components/global-search/global-search-context'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { useEffect } from 'react'

export interface ChatSidebarTriggerProps {
  open?: boolean
}

export function ChatSidebarTrigger(props: ChatSidebarTriggerProps) {
  const { selectedProject } = useChatSidebarContext()
  const { state: sidebarState, isMobile } = useSidebar()
  const { open: openSearch } = useGlobalSearch()
  const navigate = useNavigate()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Ctrl + Shift + O
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault() // ⚡ Stops Chrome Bookmark Manager

        navigate({
          to: selectedProject?.id ? `/p/${selectedProject.id}` : `/`,
        })
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedProject?.id])

  if (sidebarState === 'expanded' && !isMobile && !props.open) {
    return null
  }

  return (
    <>
      <Tooltip delayDuration={2000}>
        <TooltipTrigger asChild>
          <SidebarTrigger className="h-9 w-9 cursor-pointer" size="icon" />
        </TooltipTrigger>
        <TooltipContent>
          Toggle sidebar{' '}
          <KbdGroup>
            <Kbd>Ctrl</Kbd>
            <Kbd>B</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>
      <Tooltip delayDuration={2000}>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="cursor-pointer"
            onClick={openSearch}
          >
            <SearchIcon className="w-4 h-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          Search{' '}
          <KbdGroup>
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>
      <Tooltip delayDuration={2000}>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="cursor-pointer"
            asChild
          >
            <Link to={selectedProject?.id ? `/p/${selectedProject.id}` : `/`}>
              <MessageCirclePlusIcon className="w-4 h-4" />
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          New chat{' '}
          <KbdGroup>
            <Kbd>Ctrl</Kbd>
            <Kbd>Shift</Kbd>
            <Kbd>O</Kbd>
          </KbdGroup>
        </TooltipContent>
      </Tooltip>
    </>
  )
}
