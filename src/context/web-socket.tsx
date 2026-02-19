import { useChatSessionContext } from '@/context/chat-session'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import {
  ChatMessage,
  useWebSocket,
  WebSocketMessage,
} from '@/hooks/use-web-socket'
import { useNavigate, useParams } from '@tanstack/react-router'
import { createContext, useContext, useEffect } from 'react'
import { toast } from 'sonner'

export interface WebSocketContextValue {
  isLoading: boolean
  sendChatMessage: (payload: ChatMessage) => void
  cancelGeneration: (sessionId: string) => void
}

export const initialWebSocketContextValue: WebSocketContextValue = {
  isLoading: false,
  sendChatMessage: (payload: ChatMessage) => {},
  cancelGeneration: (sessionId: string) => {},
}

export const WebSocketContext = createContext<WebSocketContextValue>(
  initialWebSocketContextValue
)

export interface WebSocketContextProviderProps {
  children?: React.ReactNode | React.ReactNode[]
}
export function WebSocketContextProvider({
  children,
}: WebSocketContextProviderProps) {
  const { id: chatId, pid: projectId } = useParams({ strict: false })
  const navigate = useNavigate()
  const { setRecentChats, prependRecentChat, setSelectedProject } =
    useChatSidebarContext()
  const {
    setChatMessages,
    setSelectedChat,
    appendMessage,
    appendSteam,
    setIsGenerating,
  } = useChatSessionContext()
  const {
    connect,
    isConnected,
    sendMessage,
    sendChatMessage,
    cancelGeneration,
    disconnect,
  } = useWebSocket({
    onMessage: (message: WebSocketMessage) => {
      console.log('WebSocketContextProvider -> onMessage ->', message)
      if (message.type === 'message_stream') {
        appendSteam(message.payload as any)
      } else if (message.type === 'message_stream_start') {
        setIsGenerating(true)
        appendMessage(message.payload as any)
      } else if (message.type === 'chat_messages') {
        setChatMessages(message.payload)
      } else if (message.type === 'user_message') {
        appendMessage(message.payload as any)
      } else if (message.type === 'recent_chats') {
        setRecentChats(message.payload)
        if (chatId) {
          const chat = message.payload?.items?.find(
            (item: any) => item?.id === chatId
          )
          if (chat) {
            setSelectedChat(chat)
          }
        }
      } else if (message.type === 'new_chat_start') {
        setSelectedChat(message.payload)
        prependRecentChat(message.payload)
        navigate({ to: `/c/${message.payload.id}` })
      } else if (message.type === 'project') {
        setSelectedProject(message.payload)
      } else if (message.type === 'message_stream_end') {
        setIsGenerating(false)
      } else if (message.type === 'error') {
        toast.error(message.payload?.message ?? 'AI generation failed')
      }
    },
    onError: (error: Event) => {
      console.error('Error -> WebSocketContextProvider ->', error)
    },
    onClose: () => {},
  })
  console.log('isConnected->', isConnected)

  // Connect to WebSocket on mount
  useEffect(() => {
    connect()
    return () => {
      disconnect()
    }
  }, [])

  useEffect(() => {
    if (!projectId) {
      setSelectedProject(undefined)
    }
  }, [projectId])

  useEffect(() => {
    if (isConnected) {
      sendMessage({
        type: 'fetch_recent_chats',
        payload: {
          projectId,
        },
      })
    }
  }, [isConnected, projectId])

  useEffect(() => {
    if (isConnected && chatId) {
      sendMessage({
        type: 'fetch_chat_messages',
        payload: {
          chatId,
          projectId,
        },
      })
    } else if (!chatId) {
      setSelectedChat(undefined)
    }
  }, [isConnected, chatId])

  return (
    <WebSocketContext.Provider
      value={{
        ...initialWebSocketContextValue,
        sendChatMessage,
        cancelGeneration,
      }}
    >
      {children}
    </WebSocketContext.Provider>
  )
}

export function useWebSocketContext() {
  const context = useContext(WebSocketContext)
  if (!context) {
    throw new Error(
      'useWebSocketContext must be used within a WebSocketContextProvider'
    )
  }
  return context
}
