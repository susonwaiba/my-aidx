import type { Chat, Project } from '@generated/prisma'
import { createContext, useContext, useState } from 'react'

export interface ChatSidebarContextValue {
  isLoading: boolean
  selectedChat: Chat | undefined
  setSelectedChat: (data: Chat | undefined) => void
  recentChats: {
    items: any[]
    rowCount: number
  }
  setRecentChats: (data: { items: any[]; rowCount: number }) => void

  prependRecentChat: (message: any) => void

  selectedProject?: Partial<Project>
  setSelectedProject: (project: Partial<Project> | undefined) => void
  updateChatData: (chat: Chat) => void
}

export const initialChatSidebarContextValue: ChatSidebarContextValue = {
  isLoading: true,
  selectedChat: undefined,
  setSelectedChat: (data: Chat | undefined) => {},
  recentChats: { items: [], rowCount: 0 },
  setRecentChats: (data: any) => {},

  prependRecentChat: (message: any) => {},

  selectedProject: undefined,
  setSelectedProject: (project: Partial<Project> | undefined) => {},
  updateChatData: (chat: Chat) => {},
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
  const [selectedChat, setSelectedChat] = useState(
    initialChatSidebarContextValue.selectedChat
  )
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

  const updateChatData = (chat: Chat) => {
    setRecentChats((prev) => {
      const newRecentChats = { ...prev }
      const index = newRecentChats.items.findIndex((val) => val.id === chat.id)
      if (index > -1) {
        newRecentChats.items[index] = chat
      }
      return newRecentChats
    })

    // Keep the selected chat in sync so components that
    // rely on it (like inputs and headers) see the
    // latest per-chat state such as `isGenerating`.
    setSelectedChat((prev) => {
      if (prev && prev.id === chat.id) {
        return chat
      }
      return prev
    })
  }

  return (
    <ChatSidebarContext.Provider
      value={{
        isLoading,
        selectedChat,
        setSelectedChat,
        recentChats,
        setRecentChats: handleSetRecentChats,
        prependRecentChat,
        selectedProject,
        setSelectedProject,
        updateChatData,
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
