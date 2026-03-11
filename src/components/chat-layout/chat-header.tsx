import { useChatContext } from '@/components/chat-provider/chat-provider'
import { ChatSidebarTrigger } from '@/components/chat-sidebar/chat-sidebar-trigger'
import { ThemeToggle } from '@/components/theme-provider/theme-toggle'
import { Button } from '@/components/ui/button'
import { UserDropdown } from '@/components/user-dropdown/user-dropdown'
import { Link } from '@tanstack/react-router'
import { GitBranch, ShareIcon } from 'lucide-react'

export function ChatHeader() {
  const { state, toggleForkSelector } = useChatContext()

  return (
    <div className="sticky top-0 right-0 z-50 flex items-center justify-between py-2 px-4 md:px-0 bg-background/60 backdrop-blur-sm">
      <div className="flex items-center gap-1">
        <ChatSidebarTrigger />
      </div>
      <div className="flex items-center gap-1">
        {state.currentChatId ? (
          <>
            {/* Show fork button if we have forks or are in a forked chat */}
            {(state.availableForks.length > 0 ||
              state.currentChat?.parentChatId) && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="View forks"
                onClick={toggleForkSelector}
              >
                <GitBranch className="w-4 h-4" />
              </Button>
            )}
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
