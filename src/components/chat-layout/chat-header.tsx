import { ChatSidebarTrigger } from '@/components/chat-sidebar/chat-sidebar-trigger'
import { ThemeToggle } from '@/components/theme-provider/theme-toggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { UserDropdown } from '@/components/user-dropdown/user-dropdown'
import { useChatSessionContext } from '@/context/chat-session'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { useAvailableForks } from '@/lib/query-hooks'
import { Link, useParams } from '@tanstack/react-router'
import { GitBranch, ShareIcon } from 'lucide-react'

export interface ChatHeaderProps {
  title?: string
}

export function ChatHeader(props: ChatHeaderProps) {
  const { id: chatId } = useParams({ strict: false })
  const { selectedChat, selectedProject } = useChatSidebarContext()
  const { toggleForkSelector } = useChatSessionContext()
  const { data: forks } = useAvailableForks(chatId ?? '')

  const forkList = Array.isArray(forks) ? forks : []
  const showForkButton =
    !!chatId && (forkList.length > 0 || !!selectedChat?.parentChatId)

  return (
    <div className="sticky top-0 right-0 z-50 flex items-center justify-between py-2 px-4 bg-background/80 backdrop-blur-lg">
      <div className="flex items-center gap-4">
        <ChatSidebarTrigger />
        {selectedChat?.title ? (
          <div className="text-sm hidden md:inline">{selectedChat.title}</div>
        ) : props.title ? (
          <div className="text-sm hidden md:inline">{props.title}</div>
        ) : (
          <div className="text-sm hidden md:inline">
            New chat{selectedProject?.name ? ' in project' : ''}
          </div>
        )}
        {selectedProject?.name ? (
          <Badge variant="outline" className="hidden md:inline">
            {selectedProject.name}
          </Badge>
        ) : null}
      </div>
      <div className="flex items-center gap-1">
        {chatId ? (
          <>
            {showForkButton ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="View forks"
                onClick={toggleForkSelector}
              >
                <GitBranch className="w-4 h-4" />
              </Button>
            ) : null}
            <Link to="/share">
              <Button type="button" variant="ghost" size="icon" title="Share">
                <ShareIcon className="w-4 h-4" />
              </Button>
            </Link>
          </>
        ) : null}
        <ThemeToggle />
        <UserDropdown />
      </div>
    </div>
  )
}
