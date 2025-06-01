import { ReactElement } from 'react'
import { Link, Outlet, useParams } from 'react-router'
import { ChatSidebar } from '@/components/chat-sidebar/chat-sidebar'
import { ThemeToggle } from '@/components/theme-provider/theme-toggle'
import {
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import { ChatStateProvider } from '@/components/chat-provider/chat-provider'
import { Button } from '@/components/ui/button'
import { PenBoxIcon, SearchIcon, ShareIcon } from 'lucide-react'
import { LLM_CONFIGS } from '@/lib/llmConfig'
import { UserDropdown } from '@/components/user-dropdown/user-dropdown'

const INITIAL_MODEL = LLM_CONFIGS[Object.keys(LLM_CONFIGS)[0]].id

export type ChatLayoutProps = {
  children?: ReactElement | ReactElement[]
}

export function ChatLayout(props: ChatLayoutProps) {
  const params = useParams()

  return (
    <ChatStateProvider
      initialState={{
        selectedModel: INITIAL_MODEL,
        selectedMode: undefined,
        selectedTools: [],
        currentChatId: params.chatId ?? undefined,
        currentProjectId: params.projectId ?? undefined,
      }}
    >
      <SidebarProvider>
        <ChatSidebar />
        <main className="grow-1">
          <div className="sticky top-0 left-0 w-full flex items-center justify-between px-3 py-2">
            <div className="flex items-center gap-1">
              <RenderSidebarTrigger />
            </div>
            <div className="flex items-center gap-1">
              <Link to="/share">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title="Share"
                >
                  <ShareIcon className="w-4 h-4" />
                </Button>
              </Link>
              <ThemeToggle />
              <UserDropdown />
            </div>
          </div>
          {props?.children}
          <Outlet />
        </main>
      </SidebarProvider>
    </ChatStateProvider>
  )
}

export function RenderSidebarTrigger() {
  const { state: sidebarState } = useSidebar()

  if (sidebarState === 'expanded') {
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
