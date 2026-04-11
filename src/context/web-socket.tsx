import { useChatSessionContext } from '@/context/chat-session'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import {
  useWebSocket,
  type WebSocketMessage,
  type ChatMessage,
} from '@/hooks/use-web-socket'
import {
  findChatInSnapshot,
  prependChatToSidebarSnapshot,
  upsertChatInSidebarSnapshot,
} from '@/lib/chat-sidebar-utils'
import { queryKeys } from '@/lib/query-hooks'
import type { ChatSidebarSnapshot } from '@/types/chat-sidebar'
import {
  WEBSOCKET_EVENTS,
  type FetchSidebarChatsMorePayload,
  type ProjectFileListUpdatedPayload,
  type SidebarChatsMorePayload,
} from '@/shared/websocket'
import type { Chat } from '@generated/prisma'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from '@tanstack/react-router'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from 'react'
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
  fetchSidebarChatsMore: (
    input: Omit<FetchSidebarChatsMorePayload, 'requestId'>
  ) => Promise<{ appendedCount: number }>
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
  fetchSidebarChatsMore: async () => ({ appendedCount: 0 }),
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
  const queryClient = useQueryClient()
  const {
    setSelectedProject,
    setSelectedChat,
    setProjectFileListData,
    applySidebarChatsMoreResult,
    upsertChatInSidebarExtras,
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

  const sendMessageRef = useRef<(msg: WebSocketMessage) => boolean>(() => false)
  const pendingSidebarMoreRef = useRef(
    new Map<
      string,
      {
        resolve: (v: { appendedCount: number }) => void
        reject: (e: Error) => void
        timeout: ReturnType<typeof setTimeout>
      }
    >()
  )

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
        const snapshot = payload as ChatSidebarSnapshot
        queryClient.setQueryData(queryKeys.chatsSidebar, snapshot)
        if (chatId) {
          const chat = findChatInSnapshot(snapshot, chatId)
          if (chat) {
            setSelectedChat(chat)
            if (chat.isGenerating) {
              setIsGenerating(chat.isGenerating)
            }
          }
        }
      } else if (message.type === WEBSOCKET_EVENTS.NEW_CHAT_START) {
        const chat = message.payload as Chat
        setSelectedChat(chat)
        let needsSidebarRefetch = false
        queryClient.setQueryData(
          queryKeys.chatsSidebar,
          (old: ChatSidebarSnapshot | undefined) => {
            if (!old) {
              needsSidebarRefetch = true
              return old
            }
            const merged = prependChatToSidebarSnapshot(old, chat)
            if (!merged) {
              needsSidebarRefetch = true
              return old
            }
            return merged
          }
        )
        if (needsSidebarRefetch) {
          void sendMessageRef.current({
            type: WEBSOCKET_EVENTS.FETCH_RECENT_CHATS,
            payload: { projectId: projectId ?? undefined },
          })
        }
        setIsGenerating(true)
        navigate({
          to: chat.projectId
            ? `/p/${chat.projectId}/c/${chat.id}`
            : `/c/${chat.id}`,
        })
      } else if (message.type === WEBSOCKET_EVENTS.UPDATE_CHAT) {
        const updated = message.payload as Chat
        queryClient.setQueryData(
          queryKeys.chatsSidebar,
          (old: ChatSidebarSnapshot | undefined) =>
            old ? upsertChatInSidebarSnapshot(old, updated) : old
        )
        upsertChatInSidebarExtras(updated)
        if (updated.id === chatId) {
          setIsGenerating(!!updated.isGenerating)
          setSelectedChat(updated)
        }
      } else if (message.type === WEBSOCKET_EVENTS.SIDEBAR_CHATS_MORE) {
        const morePayload = message.payload as SidebarChatsMorePayload
        queryClient.setQueryData(
          queryKeys.chatsSidebar,
          (old: ChatSidebarSnapshot | undefined) => {
            if (!old) {
              return old
            }
            const pid = morePayload.projectId
            if (pid === null) {
              return {
                ...old,
                noProjectChats: {
                  ...old.noProjectChats,
                  rowCount: morePayload.rowCount,
                },
              }
            }
            const bucket = old.chatsByProjectId[pid]
            if (!bucket) {
              return old
            }
            return {
              ...old,
              chatsByProjectId: {
                ...old.chatsByProjectId,
                [pid]: { ...bucket, rowCount: morePayload.rowCount },
              },
            }
          }
        )
        const appendedCount = applySidebarChatsMoreResult(morePayload)
        const pending = pendingSidebarMoreRef.current.get(morePayload.requestId)
        if (pending) {
          clearTimeout(pending.timeout)
          pendingSidebarMoreRef.current.delete(morePayload.requestId)
          pending.resolve({ appendedCount })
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
          toast.info(String(payload.message))
        }
      } else if (message.type === WEBSOCKET_EVENTS.CANCELLED) {
        toast.info('Generation cancelled')
      } else if (message.type === WEBSOCKET_EVENTS.MESSAGE_LIKE_UPDATED) {
        if (payload.messageId) {
          messageLikeUpdated(payload as any)
        }
      } else if (message.type === WEBSOCKET_EVENTS.MESSAGE_EDITED) {
        updateMessage(payload as any)
        toast.success('Message updated')
      } else if (message.type === WEBSOCKET_EVENTS.FORK_CHAT_CREATED) {
        const forked = message.payload as Chat
        setSelectedChat(forked)
        let needsSidebarRefetch = false
        queryClient.setQueryData(
          queryKeys.chatsSidebar,
          (old: ChatSidebarSnapshot | undefined) => {
            if (!old) {
              needsSidebarRefetch = true
              return old
            }
            const merged = prependChatToSidebarSnapshot(old, forked)
            if (!merged) {
              needsSidebarRefetch = true
              return old
            }
            return merged
          }
        )
        if (needsSidebarRefetch) {
          void sendMessageRef.current({
            type: WEBSOCKET_EVENTS.FETCH_RECENT_CHATS,
            payload: { projectId: projectId ?? undefined },
          })
        }
        navigate({
          to: forked.projectId
            ? `/p/${forked.projectId}/c/${forked.id}`
            : `/c/${forked.id}`,
        })
        toast.success('Chat forked successfully')
      } else if (message.type === WEBSOCKET_EVENTS.ERROR) {
        toast.error(
          (payload?.message as string | undefined) ?? 'AI generation failed'
        )
      } else if (message.type === WEBSOCKET_EVENTS.END) {
        setIsGenerating(false)
      }
    },
    [
      appendMessage,
      appendSteam,
      applySidebarChatsMoreResult,
      chatId,
      messageLikeUpdated,
      projectId,
      updateMessage,
      navigate,
      queryClient,
      setChatMessages,
      setIsGenerating,
      setSelectedChat,
      setSelectedProject,
      setProjectFileListData,
      upsertChatInSidebarExtras,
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

  sendMessageRef.current = sendMessage

  const fetchSidebarChatsMore = useCallback(
    (input: Omit<FetchSidebarChatsMorePayload, 'requestId'>) => {
      return new Promise<{ appendedCount: number }>((resolve, reject) => {
        const requestId = crypto.randomUUID()
        const timeout = setTimeout(() => {
          pendingSidebarMoreRef.current.delete(requestId)
          reject(new Error('Sidebar load more timed out'))
        }, 30_000)
        pendingSidebarMoreRef.current.set(requestId, {
          resolve,
          reject,
          timeout,
        })
        const sent = sendMessage({
          type: WEBSOCKET_EVENTS.FETCH_SIDEBAR_CHATS_MORE,
          payload: { ...input, requestId },
        })
        if (!sent) {
          clearTimeout(timeout)
          pendingSidebarMoreRef.current.delete(requestId)
          reject(new Error('Not connected'))
        }
      })
    },
    [sendMessage]
  )

  useEffect(() => {
    if (!isConnected) {
      for (const [, pending] of pendingSidebarMoreRef.current) {
        clearTimeout(pending.timeout)
        pending.reject(new Error('Disconnected'))
      }
      pendingSidebarMoreRef.current.clear()
    }
  }, [isConnected])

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
        fetchSidebarChatsMore,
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
