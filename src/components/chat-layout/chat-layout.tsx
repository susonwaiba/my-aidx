import { ReactElement, useState } from 'react'
import { Navigate, Outlet } from '@tanstack/react-router'
import { ChatSidebar } from '@/components/chat-sidebar/chat-sidebar'
import { SidebarProvider } from '@/components/ui/sidebar'
import { useAuth } from '@/auth-provider'
import { WebSocketContextProvider } from '@/context/web-socket'
import { Spinner } from '@/components/ui/spinner'
import { ChatSidebarContextProvider } from '@/context/chat-sidebar'
import { ChatSessionContextProvider } from '@/context/chat-session'

const SIDEBAR_STORAGE_KEY = `${process.env.NEXT_PUBLIC_APP_KEY}_sidebar_state`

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

  if (!isAuthenticated) {
    if (isPending) {
      return (
        <div className="h-screen flex justify-center items-center">
          <Spinner />
        </div>
      )
    } else {
      return <Navigate to="/login" replace />
    }
  }

  return (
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
  )
}
