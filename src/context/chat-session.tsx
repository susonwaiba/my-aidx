import { createContext, useContext, useState } from 'react'

const CHAT_SESSION_CONFIG_STORAGE_KEY = `${process.env.NEXT_PUBLIC_APP_KEY}_chat_session_config`

export interface ChatSessionConfig {
  selectedModel?: string
  enableThinking?: boolean
  thinking?: string
  enableTools?: boolean
  allowedTools?: string[]
}

export interface ChatSessionContextValue {
  isLoading: boolean
  isGenerating: boolean
  setIsGenerating: (val: boolean) => void
  selectedChat: any
  setSelectedChat: (data: any) => void
  chatMessages: {
    items: any[]
    rowCount: number
  }
  setChatMessages: (data: { items: any[]; rowCount: number }) => void
  chatSessionConfig: ChatSessionConfig
  setChatSessionConfig: (config: ChatSessionConfig) => void

  appendMessage: (data: any) => void
  appendSteam: (data: any) => void
}

export const initialChatSessionContextValue: ChatSessionContextValue = {
  isLoading: false,
  isGenerating: false,
  setIsGenerating: (val: boolean) => {},
  selectedChat: undefined,
  setSelectedChat: (data: any) => {},
  chatMessages: {
    items: [],
    rowCount: 0,
  },
  setChatMessages: (data: any) => {},
  chatSessionConfig: {},
  setChatSessionConfig: (config: ChatSessionConfig) => {},

  appendMessage: (data: any) => {},
  appendSteam: (data: any) => {},
}

export const ChatSessionContext = createContext<ChatSessionContextValue>(
  initialChatSessionContextValue
)

export interface ChatSessionContextProviderProps {
  children?: React.ReactNode | React.ReactNode[]
}
export function ChatSessionContextProvider({
  children,
}: ChatSessionContextProviderProps) {
  const [chatSessionConfig, setChatSessionConfig] = useState<ChatSessionConfig>(
    JSON.parse(localStorage.getItem(CHAT_SESSION_CONFIG_STORAGE_KEY) ?? '{}')
  )
  const [isGenerating, setIsGenerating] = useState(
    initialChatSessionContextValue.isGenerating
  )
  const [isLoading, setIsLoading] = useState(
    initialChatSessionContextValue.isLoading
  )
  const [selectedChat, setSelectedChat] = useState(
    initialChatSessionContextValue.selectedChat
  )
  const [chatMessages, setChatMessages] = useState(
    initialChatSessionContextValue.chatMessages
  )

  const handleSetChatMessages = (data: any) => {
    setChatMessages((prev) => {
      if (data?.items?.length === 0) {
        return {
          items: [],
          rowCount: 0,
        }
      } else if (
        prev.items?.length >= 1 &&
        prev.items?.length <= 2 &&
        data?.items?.length === 2
      ) {
        if (prev.items[0]?.chatId === data?.items[0]?.chatId) {
          return prev
        }
      }
      return data
    })
    setIsLoading(false)
  }

  const handleChatSessionConfig = (config: ChatSessionConfig) => {
    setChatSessionConfig(config)
    localStorage.setItem(
      CHAT_SESSION_CONFIG_STORAGE_KEY,
      JSON.stringify(config)
    )
  }

  const appendMessage = (data: any) => {
    setChatMessages((prev) => {
      const newItems = [...prev.items]
      newItems.push(data)
      return {
        items: newItems,
        rowCount: prev.rowCount + 1,
      }
    })
    setIsLoading(false)
  }

  const appendSteam = (data: any) => {
    if (data.id) {
      setChatMessages((prev) => {
        console.log('appendSteam -> prev ->', prev)
        const newItems = [...prev.items]
        const lastMessage = newItems[newItems.length - 1]
        if (lastMessage) {
          console.log('lastMessage ->', lastMessage)
          if (lastMessage.id === data.id) {
            lastMessage.content = lastMessage.content + data?.content
            return {
              items: newItems,
              rowCount: prev.rowCount,
            }
          } else {
            const secondLastMessage = newItems[prev.items.length - 2]
            if (secondLastMessage.id === data.id) {
              secondLastMessage.content =
                secondLastMessage.content + data?.content
              return {
                items: newItems,
                rowCount: prev.rowCount,
              }
            }
          }
        }
        return prev
      })
    }
  }

  return (
    <ChatSessionContext.Provider
      value={{
        isLoading,
        isGenerating,
        setIsGenerating,
        selectedChat,
        setSelectedChat,
        chatMessages,
        setChatMessages: handleSetChatMessages,
        chatSessionConfig,
        setChatSessionConfig: handleChatSessionConfig,
        appendMessage,
        appendSteam,
      }}
    >
      {children}
    </ChatSessionContext.Provider>
  )
}

export function useChatSessionContext() {
  const context = useContext(ChatSessionContext)
  if (!context) {
    throw new Error(
      'useChatSessionContext must be used within a ChatSessionContextProvider'
    )
  }
  return context
}
