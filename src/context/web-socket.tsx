import { useChatSessionContext } from '@/context/chat-session'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import {
  useWebSocket,
  type WebSocketMessage,
  type ChatMessage,
} from '@/hooks/use-web-socket'
import {
  WEBSOCKET_EVENTS,
  type ProjectFileListUpdatedPayload,
} from '@/shared/websocket'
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
    setProjectFileListData,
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
      const payload = message.payload as Record<string, unknown>
      if (message.type === WEBSOCKET_EVENTS.MESSAGE_STREAM) {
        appendSteam(message.payload as any)
      } else if (message.type === WEBSOCKET_EVENTS.MESSAGE_STREAM_START) {
        appendMessage(message.payload as any)
      } else if (message.type === WEBSOCKET_EVENTS.CHAT_MESSAGES) {
        setChatMessages(payload as any)
      } else if (message.type === WEBSOCKET_EVENTS.USER_MESSAGE) {
        appendMessage(message.payload as any)
      } else if (message.type === WEBSOCKET_EVENTS.RECENT_CHATS) {
        setRecentChats(payload as any)
        if (chatId) {
          const chat = payload?.items?.find((item: any) => item?.id === chatId)
          if (chat) {
            setSelectedChat(chat)
            if (chat.isGenerating) {
              setIsGenerating(chat.isGenerating)
            }
          }
        }
      } else if (message.type === WEBSOCKET_EVENTS.NEW_CHAT_START) {
        setSelectedChat(payload as any)
        prependRecentChat(payload as any)
        setIsGenerating(true)
        navigate({
          to: message.payload?.projectId
            ? `/p/${message.payload?.projectId}/c/${message.payload.id}`
            : `/c/${message.payload.id}`,
        })
      } else if (message.type === WEBSOCKET_EVENTS.UPDATE_CHAT) {
        updateChatData(payload)
        if (payload?.id && payload.id === chatId) {
          setIsGenerating(!!payload.isGenerating)
        }
      } else if (message.type === WEBSOCKET_EVENTS.PROJECT) {
        setSelectedProject(payload)
      } else if (message.type === WEBSOCKET_EVENTS.PROJECT_FILE_LIST_UPDATED) {
        const { projectId: updatedProjectId, fileList } =
          message.payload as ProjectFileListUpdatedPayload
        setProjectFileListData(updatedProjectId, fileList)
      } else if (message.type === WEBSOCKET_EVENTS.MESSAGE_STREAM_END) {
        if (payload?.chatId && payload.chatId === chatId) {
          appendMessage(payload as any)
        }
      } else if (message.type === WEBSOCKET_EVENTS.TOOL_MESSAGE) {
        appendMessage(payload as any)
      } else if (message.type === WEBSOCKET_EVENTS.TOAST_NOTIFICATION) {
        if (payload?.message) {
          toast.info(payload.message)
        }
      } else if (message.type === WEBSOCKET_EVENTS.CANCELLED) {
        toast.info('Generation cancelled')
      } else if (message.type === WEBSOCKET_EVENTS.MESSAGE_LIKE_UPDATED) {
        if (payload.messageId) {
          messageLikeUpdated(payload)
        }
      } else if (message.type === WEBSOCKET_EVENTS.MESSAGE_EDITED) {
        updateMessage(payload)
        toast.success('Message updated')
      } else if (message.type === WEBSOCKET_EVENTS.FORK_CHAT_CREATED) {
        setSelectedChat(payload)
        prependRecentChat(payload)
        navigate({
          to: payload?.projectId
            ? `/p/${payload.projectId}/c/${payload.id}`
            : `/c/${payload.id}`,
        })
        toast.success('Chat forked successfully')
      } else if (message.type === WEBSOCKET_EVENTS.ERROR) {
        toast.error(payload?.message ?? 'AI generation failed')
      } else if (message.type === WEBSOCKET_EVENTS.END) {
        setIsGenerating(false)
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
      setProjectFileListData,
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
  }, [isConnected, chatId, projectId])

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
      toast.error(
        'Not connected to chat. Wait for the connection, then try again.'
      )
    }
    return sent
  }

  const handleForkChat = (payload: { chatId: string; messageId: string }) => {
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
