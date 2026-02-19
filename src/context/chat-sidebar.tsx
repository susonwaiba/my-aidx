import { Project } from '@generated/prisma'
import { createContext, useContext, useState } from 'react'

export interface ChatSidebarContextValue {
  isLoading: boolean
  recentChats: {
    items: any[]
    rowCount: number
  }
  setRecentChats: (data: { items: any[]; rowCount: number }) => void

  prependRecentChat: (message: any) => void

  selectedProject?: Partial<Project>
  setSelectedProject: (project: Partial<Project> | undefined) => void
}

export const initialChatSidebarContextValue: ChatSidebarContextValue = {
  isLoading: false,
  recentChats: { items: [], rowCount: 0 },
  setRecentChats: (data: any) => {},

  prependRecentChat: (message: any) => {},

  selectedProject: undefined,
  setSelectedProject: (project: Partial<Project> | undefined) => {},
}

export const ChatSidebarContext = createContext<ChatSidebarContextValue>(
  initialChatSidebarContextValue
)

export interface ChatSidebarContextProviderProps {
  children?: React.ReactNode | React.ReactNode[]
}
export function ChatSidebarContextProvider({
  children,
}: ChatSidebarContextProviderProps) {
  const [isLoading, setIsLoading] = useState(
    initialChatSidebarContextValue.isLoading
  )
  const [selectedProject, setSelectedProject] = useState<
    Partial<Project> | undefined
  >()
  const [recentChats, setRecentChats] = useState(
    initialChatSidebarContextValue.recentChats
  )

  const handleSetRecentChats = (val: any) => {
    setRecentChats(val)
    setIsLoading(false)
  }

  const prependRecentChat = (message: any) => {
    setRecentChats((prev) => {
      console.log(' ---> prependRecentChat -> prev', prev)
      const newItems = [...prev.items]
      newItems.unshift(message)
      console.log(' ---> prependRecentChat ->', newItems)
      return {
        items: newItems,
        rowCount: prev.rowCount + 1,
      }
    })
  }

  return (
    <ChatSidebarContext.Provider
      value={{
        isLoading,
        recentChats,
        setRecentChats: handleSetRecentChats,
        prependRecentChat,
        selectedProject,
        setSelectedProject,
      }}
    >
      {children}
    </ChatSidebarContext.Provider>
  )
}

export function useChatSidebarContext() {
  const context = useContext(ChatSidebarContext)
  if (!context) {
    throw new Error(
      'useChatSidebarContext must be used within a ChatSidebarContextProvider'
    )
  }
  return context
}
