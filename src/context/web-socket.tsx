import { useChatSessionContext } from '@/context/chat-session'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import {
  ChatMessage,
  useWebSocket,
  WebSocketMessage,
} from '@/hooks/use-web-socket'
import { useNavigate, useParams } from '@tanstack/react-router'
import { createContext, useCallback, useContext, useEffect } from 'react'
import { toast } from 'sonner'

export interface WebSocketContextValue {
  isLoading: boolean
  sendChatMessage: (payload: ChatMessage) => void
  cancelGeneration: (chatId: string) => void
  regenerateMessage: (payload: {
    chatId: string
    messageId: string
    model?: string
    config?: Record<string, any>
  }) => void
  likeMessage: (payload: {
    chatId: string
    messageId: string
    value: number
  }) => void
  forkChat: (payload: { chatId: string; messageId: string }) => void
  editMessage: (payload: {
    chatId: string
    messageId: string
    content: string
  }) => boolean
}

export const initialWebSocketContextValue: WebSocketContextValue = {
  isLoading: false,
  sendChatMessage: (payload: ChatMessage) => {},
  cancelGeneration: (chatId: string) => {},
  regenerateMessage: (payload: {
    chatId: string
    messageId: string
    model?: string
    config?: Record<string, any>
  }) => {},
  likeMessage: (payload: {
    chatId: string
    messageId: string
    value: number
  }) => {},
  forkChat: (payload: { chatId: string; messageId: string }) => {},
  editMessage: () => false,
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
  const {
    setRecentChats,
    prependRecentChat,
    setSelectedProject,
    setSelectedChat,
    updateChatData,
  } = useChatSidebarContext()
  const {
    setChatMessages,
    appendMessage,
    appendSteam,
    clearMessageForRegenerate,
    messageLikeUpdated,
    updateMessage,
    setIsGenerating,
  } = useChatSessionContext()

  const onMessage = useCallback(
    (message: WebSocketMessage) => {
      if (message.type === 'message_stream') {
        appendSteam(message.payload as any)
      } else if (message.type === 'message_stream_start') {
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
            if (chat.isGenerating) {
              setIsGenerating(chat.isGenerating)
            }
          }
        }
      } else if (message.type === 'new_chat_start') {
        setSelectedChat(message.payload)
        prependRecentChat(message.payload)
        setIsGenerating(true)
        navigate({
          to: message.payload?.projectId
            ? `/p/${message.payload?.projectId}/c/${message.payload.id}`
            : `/c/${message.payload.id}`,
        })
      } else if (message.type === 'update_chat') {
        updateChatData(message.payload)
        if (message.payload?.id && message.payload.id === chatId) {
          setIsGenerating(!!message.payload.isGenerating)
        }
      } else if (message.type === 'project') {
        setSelectedProject(message.payload)
      } else if (message.type === 'message_stream_end') {
        if (message.payload?.chatId && message.payload.chatId === chatId) {
          appendMessage(message.payload as any)
        }
      } else if (message.type === 'toast_notification') {
        if (message.payload?.message) {
          toast.info(message.payload?.message)
        }
      } else if (message.type === 'cancelled') {
        toast.info('Generation cancelled')
      } else if (message.type === 'message_like_updated') {
        if (message.payload.messageId) {
          messageLikeUpdated(message.payload)
        }
      } else if (message.type === 'message_edited') {
        updateMessage(message.payload)
        toast.success('Message updated')
      } else if (message.type === 'fork_chat_created') {
        setSelectedChat(message.payload)
        prependRecentChat(message.payload)
        navigate({
          to: message.payload?.projectId
            ? `/p/${message.payload.projectId}/c/${message.payload.id}`
            : `/c/${message.payload.id}`,
        })
        toast.success('Chat forked successfully')
      } else if (message.type === 'error') {
        toast.error(message.payload?.message ?? 'AI generation failed')
      }
    },
    [
      appendMessage,
      appendSteam,
      chatId,
      messageLikeUpdated,
      updateMessage,
      navigate,
      prependRecentChat,
      setChatMessages,
      setIsGenerating,
      setRecentChats,
      setSelectedChat,
      setSelectedProject,
      updateChatData,
    ]
  )

  const {
    connect,
    isConnected,
    sendMessage,
    sendChatMessage,
    cancelGeneration,
    disconnect,
  } = useWebSocket({
    onMessage,
    onError: (error: Event) => {
      console.error('Error -> WebSocketContextProvider ->', error)
    },
    onClose: () => {},
  })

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
      setChatMessages({
        items: [],
        rowCount: 0,
      })
      setIsGenerating(false)
    }
    // if (document) {
    //   const wrapper = document.getElementById('app-main-chat-input-wrapper')
    //   if (wrapper) {
    //     const textarea = wrapper?.querySelector('textarea')
    //     if (textarea) {
    //       textarea.focus()
    //     }
    //   }
    // }
  }, [isConnected, chatId])

  const handleRegenerateMessage = (payload: {
    chatId: string
    messageId: string
    model?: string
  }) => {
    clearMessageForRegenerate(payload.messageId)
    sendMessage({
      type: 'regenerate_message',
      payload: payload,
    })
  }

  const handleEditMessage = (payload: {
    chatId: string
    messageId: string
    content: string
  }) => {
    const sent = sendMessage({
      type: 'edit_message',
      payload,
    })
    if (!sent) {
      toast.error('Not connected to chat. Wait for the connection, then try again.')
    }
    return sent
  }

  const handleForkChat = (payload: {
    chatId: string
    messageId: string
  }) => {
    sendMessage({
      type: 'fork_chat',
      payload,
    })
  }

  const handleLikeMessage = (payload: {
    chatId: string
    messageId: string
    value: number
  }) => {
    sendMessage({
      type: 'like_message',
      payload: payload,
    })
  }

  return (
    <WebSocketContext.Provider
      value={{
        ...initialWebSocketContextValue,
        sendChatMessage,
        cancelGeneration,
        regenerateMessage: handleRegenerateMessage,
        likeMessage: handleLikeMessage,
        forkChat: handleForkChat,
        editMessage: handleEditMessage,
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
