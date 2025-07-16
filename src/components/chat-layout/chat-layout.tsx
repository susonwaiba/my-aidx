import { ReactElement, useEffect } from 'react'
import { Link, Navigate, Outlet, useParams, useSearchParams } from 'react-router'
import { ChatSidebar } from '@/components/chat-sidebar/chat-sidebar'
import { ThemeToggle } from '@/components/theme-provider/theme-toggle'
import {
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import { ChatStateProvider, useChatContext } from '@/components/chat-provider/chat-provider'
import { Button } from '@/components/ui/button'
import { PenBoxIcon, SearchIcon, ShareIcon, GitBranch } from 'lucide-react'
import { LLM_CONFIGS } from '@/lib/llmConfig'
import { UserDropdown } from '@/components/user-dropdown/user-dropdown'
import { useAuth } from '@/auth-provider'

const INITIAL_MODEL = LLM_CONFIGS[Object.keys(LLM_CONFIGS)[0]].id

export type ChatLayoutProps = {
  children?: ReactElement | ReactElement[]
}

function ChatLayoutContent() {
  const params = useParams()
  const [searchParams] = useSearchParams()
  const { state, fetchChatMessages, toggleForkSelector } = useChatContext()

  // Get chatId from either route params or search params
  const chatId = params.id || searchParams.get('chatId')

  // Load messages when chatId changes
  useEffect(() => {
    if (chatId && chatId !== state.currentChatId) {
      fetchChatMessages(chatId)
    }
  }, [chatId, state.currentChatId, fetchChatMessages])

  return (
    <SidebarProvider>
      <ChatSidebar />
      <main className="grow-1">
        <div className="sticky top-0 left-0 w-full flex items-center justify-between px-3 py-2 z-50 bg-background/60 backdrop-blur-sm">
          <div className="flex items-center gap-1">
            <RenderSidebarTrigger />
          </div>
          <div className="flex items-center gap-1">
            {/* Show fork button if we have forks or are in a forked chat */}
            {(state.availableForks.length > 0 || state.currentChat?.parentChatId) && (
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
            <ThemeToggle />
            <UserDropdown />
          </div>
        </div>
        <Outlet />
      </main>
    </SidebarProvider>
  )
}

export function ChatLayout() {
  const { isAuthenticated, isPending } = useAuth()
  const params = useParams()
  const [searchParams] = useSearchParams()

  if (!isAuthenticated && !isPending) {
    return <Navigate to="/login" replace />
  }

  // Get chatId from either route params or search params
  const chatId = params.id || searchParams.get('chatId')

  return (
    <ChatStateProvider
      initialState={{
        selectedModel: INITIAL_MODEL,
        selectedMode: undefined,
        selectedTools: [],
        currentChatId: chatId ?? undefined,
        // Don't set currentProjectId here - let the provider load from session storage
      }}
    >
      <ChatLayoutContent />
    </ChatStateProvider>
  )
}

export function RenderSidebarTrigger() {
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
