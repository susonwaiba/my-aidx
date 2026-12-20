import { ReactElement, useState } from 'react'
import { Navigate, Outlet } from '@tanstack/react-router'
import { ChatSidebar } from '@/components/chat-sidebar/chat-sidebar'
import { SidebarProvider } from '@/components/ui/sidebar'
import { useAuth } from '@/auth-provider'
import { WebSocketContextProvider } from '@/context/web-socket'
import { ChatSidebarContextProvider } from '@/context/chat-sidebar'
import { ChatSessionContextProvider } from '@/context/chat-session'
import { AppContextProvider } from '@/context/app'

const SIDEBAR_STORAGE_KEY = `${process.env.APP_PUBLIC_APP_KEY}_sidebar_state`

export type ChatLayoutProps = {
  children?: ReactElement | ReactElement[]
}

export function ChatLayoutInternal({ children }: ChatLayoutProps) {
  const [isOpen, setIsOpen] = useState<boolean>(
    localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  )
  return (
    <SidebarProvider
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open)
        localStorage.setItem(SIDEBAR_STORAGE_KEY, open ? 'true' : 'false')
      }}
    >
      <ChatSidebar />
      {children}
    </SidebarProvider>
  )
}

export function ChatLayout() {
  const { isAuthenticated, isPending } = useAuth()

  if (!isAuthenticated && !isPending) {
    return <Navigate to="/login" replace />
  }

  return (
    <AppContextProvider>
      <ChatSidebarContextProvider>
        <ChatSessionContextProvider>
          <WebSocketContextProvider>
            <ChatLayoutInternal>
              <main className="grow max-w-full">
                <Outlet />
              </main>
            </ChatLayoutInternal>
          </WebSocketContextProvider>
        </ChatSessionContextProvider>
      </ChatSidebarContextProvider>
    </AppContextProvider>
  )
}
