import { ReactElement } from 'react'
import { Link, Outlet } from 'react-router'
import { ChatSidebar } from '@/components/chat-sidebar/chat-sidebar'
import { ThemeToggle } from '@/components/theme-provider/theme-toggle'
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { ChatStateProvider } from '@/components/chat-provider/chat-provider'
import { Button } from '../ui/button'
import { PenBoxIcon } from 'lucide-react'

export type ChatLayoutProps = {
  children?: ReactElement | ReactElement[]
}

export function ChatLayout(props: ChatLayoutProps) {
  return (
    <ChatStateProvider>
      <SidebarProvider>
        <ChatSidebar />
        <main className="grow-1">
          <div className="sticky top-0 left-0 w-full flex items-center justify-between px-3 py-2">
            <div className="flex items-center gap-1">
              <SidebarTrigger
                className="h-9 w-9"
                size="icon"
                title="Toggle sidebar"
              />
              <Link to="/">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title="New chat"
                >
                  <PenBoxIcon className="w-4 h-4" />
                </Button>
              </Link>
            </div>
            <div>
              <ThemeToggle />
            </div>
          </div>
          {props?.children}
          <Outlet />
        </main>
      </SidebarProvider>
    </ChatStateProvider>
  )
}
