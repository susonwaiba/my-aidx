import {
  Dispatch,
  ReactNode,
  createContext,
  useEffect,
  useReducer,
  useCallback,
  useContext,
  useRef,
} from 'react'
import type { Chat, Message } from '@generated/prisma'
import type { Project } from '@generated/prisma'
import { useNavigate } from '@tanstack/react-router'
import { useWebSocket, WebSocketMessage } from '@/hooks/use-web-socket'
import {
  useChats,
  useChatMessages,
  useForkChat,
  useDeleteMessage,
  useAvailableForks,
} from '@/lib/query-hooks'
import { LLM_DEFAULT_MODEL } from '@/lib/llmConfig'

export type ChatState = {
  messages: Message[] | undefined
  isLoading: boolean
  selectedModel: string | undefined
  selectedMode: string | undefined
  selectedTools: string[]
  currentChat: Chat | undefined
  selectedPrompt: string
  shouldAutoScroll: boolean
  isScrolledUp: boolean
  currentProject: Project | undefined
  currentChatId: string | undefined
  currentProjectId: string | undefined
  sidebarChats: Chat[]
  isSidebarLoading: boolean
  // Fork-related state
  availableForks: Chat[]
  currentForkId: string | undefined
  showForkSelector: boolean
}

const initialChatState: ChatState = {
  messages: undefined,
  isLoading: false,
  selectedModel: LLM_DEFAULT_MODEL,
  selectedMode: undefined,
  selectedTools: [],
  currentChat: undefined,
  selectedPrompt: '',
  shouldAutoScroll: true,
  isScrolledUp: false,
  currentProject: undefined,
  currentChatId: undefined,
  currentProjectId: undefined,
  sidebarChats: [],
  isSidebarLoading: true,
  // Fork-related state
  availableForks: [],
  currentForkId: undefined,
  showForkSelector: false,
}

export const CHAT_STATE_ACTION = {
  SET_STATE: 'SET_STATE',
  SET_MESSAGES: 'SET_MESSAGES',
  SET_LOADING: 'SET_LOADING',
  SET_SELECTED_MODEL: 'SET_SELECTED_MODEL',
  SET_SELECTED_MODE: 'SET_SELECTED_MODE',
  SET_SELECTED_TOOLS: 'SET_SELECTED_TOOLS',
  SET_CURRENT_CHAT: 'SET_CURRENT_CHAT',
  SET_SELECTED_PROMPT: 'SET_SELECTED_PROMPT',
  SET_AUTO_SCROLL: 'SET_AUTO_SCROLL',
  SET_SCROLLED_UP: 'SET_SCROLLED_UP',
  SET_CURRENT_PROJECT: 'SET_CURRENT_PROJECT',
  APPEND_MESSAGE: 'APPEND_MESSAGE',
  UPDATE_LAST_MESSAGE: 'UPDATE_LAST_MESSAGE',
  UPDATE_MESSAGE_BY_ID: 'UPDATE_MESSAGE_BY_ID',
  REPLACE_MESSAGE_CONTENT: 'REPLACE_MESSAGE_CONTENT',
  RESET_MESSAGES: 'RESET_MESSAGES',
  SET_CURRENT_CHAT_ID: 'SET_CURRENT_CHAT_ID',
  SET_CURRENT_PROJECT_ID: 'SET_CURRENT_PROJECT_ID',
  SET_SIDEBAR_CHATS: 'SET_SIDEBAR_CHATS',
  SET_SIDEBAR_LOADING: 'SET_SIDEBAR_LOADING',
  REMOVE_MESSAGES_AFTER: 'REMOVE_MESSAGES_AFTER',
  REMOVE_MESSAGE: 'REMOVE_MESSAGE',
  SET_AVAILABLE_FORKS: 'SET_AVAILABLE_FORKS',
  SET_CURRENT_FORK_ID: 'SET_CURRENT_FORK_ID',
  SET_SHOW_FORK_SELECTOR: 'SET_SHOW_FORK_SELECTOR',
} as const

export type ChatStateActionSetState = {
  type: typeof CHAT_STATE_ACTION.SET_STATE
  payload: Partial<ChatState>
}

export type ChatStateActionSetMessages = {
  type: typeof CHAT_STATE_ACTION.SET_MESSAGES
  payload: Message[] | undefined
}

export type ChatStateActionSetLoading = {
  type: typeof CHAT_STATE_ACTION.SET_LOADING
  payload: boolean
}

export type ChatStateActionSetSelectedModel = {
  type: typeof CHAT_STATE_ACTION.SET_SELECTED_MODEL
  payload: string | undefined
}

export type ChatStateActionSetSelectedMode = {
  type: typeof CHAT_STATE_ACTION.SET_SELECTED_MODE
  payload: string | undefined
}

export type ChatStateActionSetSelectedTools = {
  type: typeof CHAT_STATE_ACTION.SET_SELECTED_TOOLS
  payload: string[]
}

export type ChatStateActionSetCurrentChat = {
  type: typeof CHAT_STATE_ACTION.SET_CURRENT_CHAT
  payload: Chat | undefined
}

export type ChatStateActionSetSelectedPrompt = {
  type: typeof CHAT_STATE_ACTION.SET_SELECTED_PROMPT
  payload: string
}

export type ChatStateActionSetAutoScroll = {
  type: typeof CHAT_STATE_ACTION.SET_AUTO_SCROLL
  payload: boolean
}

export type ChatStateActionSetScrolledUp = {
  type: typeof CHAT_STATE_ACTION.SET_SCROLLED_UP
  payload: boolean
}

export type ChatStateActionSetCurrentProject = {
  type: typeof CHAT_STATE_ACTION.SET_CURRENT_PROJECT
  payload: Project | undefined
}

export type ChatStateActionAppendMessage = {
  type: typeof CHAT_STATE_ACTION.APPEND_MESSAGE
  payload: Message
}

export type ChatStateActionUpdateLastMessage = {
  type: typeof CHAT_STATE_ACTION.UPDATE_LAST_MESSAGE
  payload: Message
}

export type ChatStateActionUpdateMessageById = {
  type: typeof CHAT_STATE_ACTION.UPDATE_MESSAGE_BY_ID
  payload: { messageId: string; updates: Partial<Message> }
}

export type ChatStateActionReplaceMessageContent = {
  type: typeof CHAT_STATE_ACTION.REPLACE_MESSAGE_CONTENT
  payload: { messageId: string; content: string; metadata?: Partial<Message> }
}

export type ChatStateActionResetMessages = {
  type: typeof CHAT_STATE_ACTION.RESET_MESSAGES
}

export type ChatStateActionSetCurrentChatId = {
  type: typeof CHAT_STATE_ACTION.SET_CURRENT_CHAT_ID
  payload: string | undefined
}

export type ChatStateActionSetCurrentProjectId = {
  type: typeof CHAT_STATE_ACTION.SET_CURRENT_PROJECT_ID
  payload: string | undefined
}

export type ChatStateActionSetSidebarChats = {
  type: typeof CHAT_STATE_ACTION.SET_SIDEBAR_CHATS
  payload: Chat[]
}

export type ChatStateActionSetSidebarLoading = {
  type: typeof CHAT_STATE_ACTION.SET_SIDEBAR_LOADING
  payload: boolean
}

export type ChatStateActionRemoveMessagesAfter = {
  type: typeof CHAT_STATE_ACTION.REMOVE_MESSAGES_AFTER
  payload: string
}

export type ChatStateActionRemoveMessage = {
  type: typeof CHAT_STATE_ACTION.REMOVE_MESSAGE
  payload: string
}

export type ChatStateActionSetAvailableForks = {
  type: typeof CHAT_STATE_ACTION.SET_AVAILABLE_FORKS
  payload: Chat[]
}

export type ChatStateActionSetCurrentForkId = {
  type: typeof CHAT_STATE_ACTION.SET_CURRENT_FORK_ID
  payload: string | undefined
}

export type ChatStateActionSetShowForkSelector = {
  type: typeof CHAT_STATE_ACTION.SET_SHOW_FORK_SELECTOR
  payload: boolean
}

export type ChatStateAction =
  | ChatStateActionSetState
  | ChatStateActionSetMessages
  | ChatStateActionSetLoading
  | ChatStateActionSetSelectedModel
  | ChatStateActionSetSelectedMode
  | ChatStateActionSetSelectedTools
  | ChatStateActionSetCurrentChat
  | ChatStateActionSetSelectedPrompt
  | ChatStateActionSetAutoScroll
  | ChatStateActionSetScrolledUp
  | ChatStateActionSetCurrentProject
  | ChatStateActionAppendMessage
  | ChatStateActionUpdateLastMessage
  | ChatStateActionUpdateMessageById
  | ChatStateActionReplaceMessageContent
  | ChatStateActionResetMessages
  | ChatStateActionSetCurrentChatId
  | ChatStateActionSetCurrentProjectId
  | ChatStateActionSetSidebarChats
  | ChatStateActionSetSidebarLoading
  | ChatStateActionRemoveMessagesAfter
  | ChatStateActionRemoveMessage
  | ChatStateActionSetAvailableForks
  | ChatStateActionSetCurrentForkId
  | ChatStateActionSetShowForkSelector

const chatStateReducer = (
  state: ChatState,
  action: ChatStateAction
): ChatState => {
  switch (action.type) {
    case CHAT_STATE_ACTION.SET_STATE: {
      return {
        ...state,
        ...action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_MESSAGES: {
      return {
        ...state,
        messages: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_LOADING: {
      return {
        ...state,
        isLoading: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_SELECTED_MODEL: {
      return {
        ...state,
        selectedModel: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_SELECTED_MODE: {
      return {
        ...state,
        selectedMode: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_SELECTED_TOOLS: {
      return {
        ...state,
        selectedTools: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_CURRENT_CHAT: {
      return {
        ...state,
        currentChat: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_SELECTED_PROMPT: {
      return {
        ...state,
        selectedPrompt: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_AUTO_SCROLL: {
      return {
        ...state,
        shouldAutoScroll: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_SCROLLED_UP: {
      return {
        ...state,
        isScrolledUp: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_CURRENT_PROJECT: {
      return {
        ...state,
        currentProject: action.payload,
      }
    }
    case CHAT_STATE_ACTION.APPEND_MESSAGE: {
      return {
        ...state,
        messages: [...(state.messages ?? []), action.payload],
      }
    }
    case CHAT_STATE_ACTION.UPDATE_LAST_MESSAGE: {
      if (!state.messages?.length) return state
      const newMessages = [...state.messages]
      const lastIndex = newMessages.length - 1
      const lastMessage = newMessages[lastIndex]
      if (lastMessage?.role === action?.payload?.role) {
        newMessages[lastIndex] = {
          ...lastMessage,
          ...action.payload,
          content: `${lastMessage?.content ?? ''}${
            action?.payload?.content ?? ''
          }`,
        }
      } else {
        const secondLastIndex = newMessages.length - 2
        const secondLastMessage = newMessages[secondLastIndex]
        if (secondLastMessage?.role === action?.payload?.role) {
          newMessages[secondLastIndex] = {
            ...secondLastMessage,
            ...action.payload,
            content: `${secondLastMessage?.content ?? ''}${
              action?.payload?.content ?? ''
            }`,
          }
        }
      }
      return {
        ...state,
        messages: newMessages,
      }
    }
    case CHAT_STATE_ACTION.UPDATE_MESSAGE_BY_ID: {
      if (!state.messages?.length) return state
      const newMessages = [...state.messages]
      const messageIndex = newMessages.findIndex(
        (msg) => msg.id === action.payload.messageId
      )
      if (messageIndex === -1) return state

      const currentMessage = newMessages[messageIndex]
      newMessages[messageIndex] = {
        ...currentMessage,
        ...action.payload.updates,
        content:
          action.payload.updates.content !== undefined
            ? action.payload.updates.content
            : currentMessage.content,
        updatedAt: new Date(), // Always update the timestamp when content changes
      }

      return {
        ...state,
        messages: newMessages,
      }
    }
    case CHAT_STATE_ACTION.REPLACE_MESSAGE_CONTENT: {
      if (!state.messages?.length) return state
      const newMessages = [...state.messages]
      const messageIndex = newMessages.findIndex(
        (msg) => msg.id === action.payload.messageId
      )
      if (messageIndex === -1) return state

      const currentMessage = newMessages[messageIndex]
      newMessages[messageIndex] = {
        ...currentMessage,
        content: action.payload.content,
        ...action.payload.metadata,
        updatedAt: new Date(),
      }

      return {
        ...state,
        messages: newMessages,
      }
    }
    case CHAT_STATE_ACTION.RESET_MESSAGES: {
      return {
        ...state,
        messages: [],
      }
    }
    case CHAT_STATE_ACTION.SET_CURRENT_CHAT_ID: {
      return {
        ...state,
        currentChatId: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_CURRENT_PROJECT_ID: {
      return {
        ...state,
        currentProjectId: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_SIDEBAR_CHATS: {
      return {
        ...state,
        sidebarChats: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_SIDEBAR_LOADING: {
      return {
        ...state,
        isSidebarLoading: action.payload,
      }
    }
    case CHAT_STATE_ACTION.REMOVE_MESSAGES_AFTER: {
      if (!state.messages) return state
      const messageIndex = state.messages.findIndex(
        (msg) => msg.id === action.payload
      )
      if (messageIndex === -1) return state

      return {
        ...state,
        messages: state.messages.slice(0, messageIndex + 1),
      }
    }
    case CHAT_STATE_ACTION.REMOVE_MESSAGE: {
      if (!state.messages) return state
      const messageIndex = state.messages.findIndex(
        (msg) => msg.id === action.payload
      )
      if (messageIndex === -1) return state

      return {
        ...state,
        messages: state.messages.filter((msg) => msg.id !== action.payload),
      }
    }
    case CHAT_STATE_ACTION.SET_AVAILABLE_FORKS: {
      return {
        ...state,
        availableForks: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_CURRENT_FORK_ID: {
      return {
        ...state,
        currentForkId: action.payload,
      }
    }
    case CHAT_STATE_ACTION.SET_SHOW_FORK_SELECTOR: {
      return {
        ...state,
        showForkSelector: action.payload,
      }
    }
    default: {
      return state
    }
  }
}

export const ChatContext = createContext<ChatState>(initialChatState)
export const ChatDispatchContext = createContext<Dispatch<ChatStateAction>>(
  () => {}
)

export type ChatContextValue = {
  state: ChatState
  dispatch: Dispatch<ChatStateAction>
  refetchSidebarChats: () => Promise<any>
  handleUserSubmit: (input: string) => Promise<void>
  handleRegenerate: (messageId: string) => Promise<void>
  handleFork: (messageId: string) => Promise<void>
  handleDelete: (messageId: string) => Promise<void>
  fetchAvailableForks: () => Promise<void>
  switchToFork: (forkId: string) => Promise<void>
  toggleForkSelector: () => void
  handleStopGeneration: () => void
}

export const ChatContextWithActions = createContext<ChatContextValue>({
  state: initialChatState,
  dispatch: () => {},
  refetchSidebarChats: async () => {},
  handleUserSubmit: async () => {},
  handleRegenerate: async () => {},
  handleFork: async () => {},
  handleDelete: async () => {},
  fetchAvailableForks: async () => {},
  switchToFork: async () => {},
  toggleForkSelector: () => {},
  handleStopGeneration: () => {},
})

export type ChatStateProviderProps = {
  initialState?: Partial<ChatState>
  children: ReactNode
}

export function ChatStateProvider({
  initialState,
  children,
}: ChatStateProviderProps) {
  // Load selected project from session storage on mount
  const savedProjectId = sessionStorage.getItem('selectedProjectId')
  const initialProjectId = savedProjectId || initialState?.currentProjectId

  const [state, dispatch] = useReducer(chatStateReducer, {
    ...initialChatState,
    ...initialState,
    currentProjectId: initialProjectId,
  })
  const navigate = useNavigate()
  const messagesRef = useRef<Message[] | undefined>(state.messages)
  const currentSessionIdRef = useRef<string | null>(null)

  // TanStack Query hooks
  const {
    data: sidebarChats,
    isLoading: isSidebarLoading,
    refetch: refetchSidebarChats,
  } = useChats(state.currentProjectId)
  const { data: chatData, isLoading: isMessagesLoading } = useChatMessages(
    state.currentChatId || ''
  )
  const { data: availableForks } = useAvailableForks(state.currentChatId || '')

  // Mutation hooks
  const forkChatMutation = useForkChat()
  const deleteMessageMutation = useDeleteMessage()

  // Sync initialState
  useEffect(() => {
    if (initialState?.currentChatId === undefined) {
      dispatch({
        type: CHAT_STATE_ACTION.SET_STATE,
        payload: {
          ...initialState,
          currentChat: undefined,
          messages: undefined,
        },
      })
    } else {
      dispatch({
        type: CHAT_STATE_ACTION.SET_STATE,
        payload: initialState ?? {},
      })
    }
  }, [initialState])

  // Save selected project to session storage when it changes
  useEffect(() => {
    if (state.currentProjectId) {
      sessionStorage.setItem('selectedProjectId', state.currentProjectId)
    } else {
      sessionStorage.removeItem('selectedProjectId')
    }
  }, [state.currentProjectId])

  // Sync sidebar chats with query data
  useEffect(() => {
    if (sidebarChats && Array.isArray(sidebarChats)) {
      dispatch({
        type: CHAT_STATE_ACTION.SET_SIDEBAR_CHATS,
        payload: sidebarChats,
      })
    }
  }, [sidebarChats])

  // Sync sidebar loading state
  useEffect(() => {
    dispatch({
      type: CHAT_STATE_ACTION.SET_SIDEBAR_LOADING,
      payload: isSidebarLoading,
    })
  }, [isSidebarLoading])

  // Sync chat messages and data with query data
  useEffect(() => {
    if (chatData) {
      if (chatData.messages) {
        dispatch({
          type: CHAT_STATE_ACTION.SET_STATE,
          payload: {
            messages: chatData.messages,
            currentForkId: state.currentChatId,
            currentProjectId: chatData.projectId,
          },
        })
      }
    }
  }, [chatData, state.currentChatId])

  // Sync available forks
  useEffect(() => {
    if (availableForks && Array.isArray(availableForks)) {
      dispatch({
        type: CHAT_STATE_ACTION.SET_AVAILABLE_FORKS,
        payload: availableForks,
      })
    }
  }, [availableForks])

  // Memoize WebSocket callbacks to prevent unnecessary reconnections
  const handleWebSocketMessage = useCallback(
    (message: WebSocketMessage) => {
      switch (message.type) {
        case 'connected': {
          console.log('WebSocket connected')
          break
        }
        case 'authenticated':
          console.log('WebSocket authenticated')
          break
        case 'newChat':
          // Handle new chat creation
          dispatch({
            type: CHAT_STATE_ACTION.SET_STATE,
            payload: {
              currentChatId: message.payload.chat.id,
              currentChat: message.payload.chat,
              isLoading: true,
            },
          })
          // Refresh sidebar chats to include the new chat
          refetchSidebarChats()
          // Navigate to the new chat URL
          navigate({ to: `/c/${message.payload.chat.id}` })
          break
        case 'message_stream_start':
          // Handle new message creation for streaming
          if (message.payload.id) {
            console.debug('Received message_stream_start:', {
              id: message.payload.id,
              role: message.payload.role,
              model: message.payload.model,
              functionName: message.payload.functionName,
              toolCall: message.payload.toolCall,
            })

            let rawResponseJson = null
            // For tool messages, store tool call information in rawResponseJson if available
            if (message.payload.role === 'tool' && message.payload.toolCall) {
              rawResponseJson = JSON.stringify({
                toolCall: message.payload.toolCall,
              })
            }

            const newMessage = {
              id: message.payload.id,
              content: '', // Empty content initially
              role: message.payload.role as 'assistant' | 'tool',
              createdAt: new Date(),
              updatedAt: new Date(),
              userId: '0', // Will be set by the server
              chatId: state.currentChatId || '',
              projectId: state.currentProjectId || null,
              model: message.payload.model || state.selectedModel || '',
              tokenUsage: 0,
              rawResponseJson: rawResponseJson,
              rawToolCallJson: null,
              deletedAt: null,
            }
            dispatch({
              type: CHAT_STATE_ACTION.APPEND_MESSAGE,
              payload: newMessage,
            })
          }
          break
        case 'message':
          // Handle complete message
          if (message.payload.message) {
            // Skip messages with undefined content (these are sent by server to avoid sending full content)
            if (message.payload.message.content === undefined) {
              break
            }

            // If this is a user message, it might be replacing our temporary one
            if (message.payload.message.role === 'user') {
              // Remove the temporary message and add the real one
              const currentMessages = messagesRef.current || []
              const filteredMessages = currentMessages.filter(
                (msg) => !msg.id.startsWith('temp-')
              )
              dispatch({
                type: CHAT_STATE_ACTION.SET_MESSAGES,
                payload: [...filteredMessages, message.payload.message],
              })
            } else {
              dispatch({
                type: CHAT_STATE_ACTION.APPEND_MESSAGE,
                payload: message.payload.message,
              })
            }
          }
          break
        case 'message_stream':
          // Handle streaming message content with message ID
          if (message.payload.id && message.payload.message) {
            // Skip messages with undefined content
            if (message.payload.message.content === undefined) {
              break
            }

            console.debug('Received message_stream:', {
              id: message.payload.id,
              content: message.payload.message.content,
              role: message.payload.message.role,
              currentMessagesCount: messagesRef.current?.length || 0,
            })

            // Update the specific message by ID
            // For streaming, we need to append content to existing content
            const currentMessages = messagesRef.current || []
            const targetMessage = currentMessages.find(
              (msg) => msg.id === message.payload.id
            )

            if (targetMessage) {
              const newContent =
                targetMessage.content + (message.payload.message.content || '')
              console.debug('Updating existing message:', {
                id: message.payload.id,
                oldContentLength: targetMessage.content.length,
                newContentLength: newContent.length,
              })

              // For tool messages, preserve the tool call information from message_stream_start
              let rawResponseJson = targetMessage.rawResponseJson
              if (
                message.payload.message.role === 'tool' &&
                message.payload.message.rawResponseJson
              ) {
                // Only update rawResponseJson if it's not already set (from message_stream_start)
                if (!rawResponseJson) {
                  rawResponseJson = message.payload.message.rawResponseJson
                }
              } else if (message.payload.message.rawResponseJson) {
                rawResponseJson = message.payload.message.rawResponseJson
              }

              dispatch({
                type: CHAT_STATE_ACTION.UPDATE_MESSAGE_BY_ID,
                payload: {
                  messageId: message.payload.id,
                  updates: {
                    content: newContent,
                    // Update other fields if provided
                    ...(rawResponseJson && { rawResponseJson }),
                    ...(message.payload.tokenUsage && {
                      tokenUsage: message.payload.tokenUsage,
                    }),
                  },
                },
              })
            } else {
              console.warn('Target message not found for streaming update:', {
                id: message.payload.id,
                availableIds: currentMessages.map((m) => m.id),
              })
              // If message doesn't exist yet, create it as a fallback
              const fallbackMessage = {
                id: message.payload.id,
                content: message.payload.message.content || '',
                role: message.payload.message.role || 'assistant',
                createdAt: new Date(),
                updatedAt: new Date(),
                userId: '0',
                chatId: state.currentChatId || '',
                projectId: state.currentProjectId || null,
                model:
                  message.payload.message.model || state.selectedModel || '',
                tokenUsage: message.payload.tokenUsage || 0,
                rawResponseJson:
                  message.payload.message.rawResponseJson || null,
                rawToolCallJson:
                  message.payload.message.rawToolCallJson || null,
                deletedAt: null,
              }
              dispatch({
                type: CHAT_STATE_ACTION.APPEND_MESSAGE,
                payload: fallbackMessage,
              })
            }
          }
          break
        case 'message_stream_end':
          // Handle end of streaming for a specific message
          if (message.payload.id && message.payload.message) {
            console.debug('Received message_stream_end:', {
              id: message.payload.id,
              role: message.payload.message.role,
              contentLength: message.payload.message.content?.length || 0,
            })

            // Get the current message to preserve existing tool call information
            const currentMessages = messagesRef.current || []
            const currentMessage = currentMessages.find(
              (msg) => msg.id === message.payload.id
            )

            // For tool messages, preserve the tool call information from message_stream_start
            let rawResponseJson = currentMessage?.rawResponseJson
            if (
              message.payload.message.role === 'tool' &&
              message.payload.message.rawResponseJson
            ) {
              // Only update rawResponseJson if it's not already set (from message_stream_start)
              if (!rawResponseJson) {
                rawResponseJson = message.payload.message.rawResponseJson
              }
            } else if (message.payload.message.rawResponseJson) {
              rawResponseJson = message.payload.message.rawResponseJson
            }

            // Replace the message content with final content and metadata
            dispatch({
              type: CHAT_STATE_ACTION.REPLACE_MESSAGE_CONTENT,
              payload: {
                messageId: message.payload.id,
                content: message.payload.message.content || '',
                metadata: {
                  // Update other fields if provided
                  ...(rawResponseJson && { rawResponseJson }),
                  ...(message.payload.message.tokenUsage && {
                    tokenUsage: message.payload.message.tokenUsage,
                  }),
                },
              },
            })
          }
          break
        case 'end':
          // Handle end of stream
          dispatch({
            type: CHAT_STATE_ACTION.SET_LOADING,
            payload: false,
          })
          break
        case 'error':
          console.error('WebSocket error:', message.payload.message)
          dispatch({
            type: CHAT_STATE_ACTION.SET_LOADING,
            payload: false,
          })
          break
        case 'cancelled':
          console.log('Generation cancelled')
          dispatch({
            type: CHAT_STATE_ACTION.SET_LOADING,
            payload: false,
          })
          break
      }
    },
    [
      dispatch,
      navigate,
      state.currentChatId,
      state.currentProjectId,
      state.selectedModel,
      refetchSidebarChats,
    ]
  )

  const handleWebSocketError = useCallback(
    (error: Event) => {
      console.error('WebSocket error:', error)
      dispatch({ type: CHAT_STATE_ACTION.SET_LOADING, payload: false })
    },
    [dispatch]
  )

  const handleWebSocketClose = useCallback(() => {
    console.log('WebSocket connection closed')
  }, [])

  // WebSocket connection
  const { connect, sendChatMessage, cancelGeneration } = useWebSocket({
    onMessage: handleWebSocketMessage,
    onError: handleWebSocketError,
    onClose: handleWebSocketClose,
  })

  const handleUserSubmit = useCallback(
    async (input: string) => {
      if (!input.trim()) return

      // Set loading state
      dispatch({ type: CHAT_STATE_ACTION.SET_LOADING, payload: true })

      // Add user message immediately for better UX
      const userMessage = {
        id: `temp-${Date.now()}`,
        content: input.trim(),
        role: 'user' as const,
        createdAt: new Date(),
        updatedAt: new Date(),
        userId: '0', // Will be set by the server
        chatId: state.currentChatId || '',
        projectId: state.currentProjectId || null,
        model: state.selectedModel || LLM_DEFAULT_MODEL,
        tokenUsage: 0,
        rawResponseJson: null,
        rawToolCallJson: null,
        deletedAt: null,
      }
      dispatch({ type: CHAT_STATE_ACTION.APPEND_MESSAGE, payload: userMessage })

      try {
        // Send message via WebSocket
        const success = sendChatMessage({
          message: input,
          model: state.selectedModel || LLM_DEFAULT_MODEL,
          chatId: state.currentChatId,
          projectId: state.currentProjectId,
        })

        if (!success) {
          throw new Error('Failed to send message via WebSocket')
        }
      } catch (error) {
        console.error('Error submitting chat:', error)
        dispatch({ type: CHAT_STATE_ACTION.SET_LOADING, payload: false })
      }
    },
    [
      state.selectedModel,
      state.currentChatId,
      state.currentProjectId,
      dispatch,
      sendChatMessage,
    ]
  )

  const handleStopGeneration = useCallback(async () => {
    const sessionId = currentSessionIdRef.current
    if (sessionId) {
      try {
        const success = cancelGeneration(sessionId)
        if (success) {
          console.log('Generation cancellation request sent')
        }
      } catch (error) {
        console.error('Error sending cancellation request:', error)
      }
    }

    // Reset loading state immediately
    dispatch({ type: CHAT_STATE_ACTION.SET_LOADING, payload: false })
    currentSessionIdRef.current = null
  }, [cancelGeneration, dispatch])

  // Update messages ref when state.messages changes
  useEffect(() => {
    messagesRef.current = state.messages
  }, [state.messages])

  useEffect(() => {
    if (initialState) {
      dispatch({
        type: CHAT_STATE_ACTION.SET_STATE,
        payload: initialState,
      })
    }
  }, [initialState])

  useEffect(() => {
    refetchSidebarChats()
  }, [refetchSidebarChats])

  // Connect to WebSocket on mount
  useEffect(() => {
    connect()
  }, [connect])

  const handleRegenerate = useCallback(
    async (messageId: string) => {
      if (!state.messages) return

      // Find the message to regenerate
      const messageIndex = state.messages.findIndex(
        (msg) => msg.id === messageId
      )
      if (messageIndex === -1) return

      const message = state.messages[messageIndex]

      // Only regenerate assistant and tool messages
      if (message.role !== 'assistant' && message.role !== 'tool') return

      // Find the user message that preceded this AI response
      let userMessageIndex = messageIndex - 1
      while (
        userMessageIndex >= 0 &&
        state.messages[userMessageIndex].role !== 'user'
      ) {
        userMessageIndex--
      }

      if (userMessageIndex === -1) return

      const userMessage = state.messages[userMessageIndex]

      // Remove messages after the user message (including the AI response we want to regenerate)
      dispatch({
        type: CHAT_STATE_ACTION.REMOVE_MESSAGES_AFTER,
        payload: userMessage.id,
      })

      // Re-submit the user message to regenerate the AI response
      await handleUserSubmit(userMessage.content)
    },
    [state.messages, handleUserSubmit, dispatch]
  )

  const handleFork = useCallback(
    async (messageId: string) => {
      if (!state.messages || !state.currentChatId) return

      // Find the message to fork from
      const messageIndex = state.messages.findIndex(
        (msg) => msg.id === messageId
      )
      if (messageIndex === -1) return

      try {
        const forkedChat = await forkChatMutation.mutateAsync({
          chatId: state.currentChatId,
          messageId: messageId,
          projectId: state.currentProjectId,
        })

        // Navigate to the new forked chat
        navigate({ to: `/c/${forkedChat.id}` })

        // Refresh sidebar chats to include the new fork
        refetchSidebarChats()
      } catch (error) {
        console.error('Error creating fork:', error)
      }
    },
    [
      state.messages,
      state.currentChatId,
      state.currentProjectId,
      navigate,
      refetchSidebarChats,
      forkChatMutation,
    ]
  )

  const handleDelete = useCallback(
    async (messageId: string) => {
      if (!state.messages) return

      try {
        await deleteMessageMutation.mutateAsync(messageId)

        // Remove the message from the local state
        dispatch({
          type: CHAT_STATE_ACTION.REMOVE_MESSAGE,
          payload: messageId,
        })

        // Refresh sidebar chats to update any chat metadata
        refetchSidebarChats()
      } catch (error) {
        console.error('Error deleting message:', error)
      }
    },
    [state.messages, dispatch, refetchSidebarChats, deleteMessageMutation]
  )

  const fetchAvailableForks = useCallback(async () => {
    // This is now handled by the useAvailableForks hook
    // The data is automatically synced to state via useEffect
  }, [])

  const switchToFork = useCallback(
    async (forkId: string) => {
      try {
        navigate({ to: `/c/${forkId}` })

        // Update current fork ID
        dispatch({
          type: CHAT_STATE_ACTION.SET_CURRENT_FORK_ID,
          payload: forkId,
        })

        // Hide fork selector
        dispatch({
          type: CHAT_STATE_ACTION.SET_SHOW_FORK_SELECTOR,
          payload: false,
        })
      } catch (error) {
        console.error('Error switching to fork:', error)
      }
    },
    [dispatch, navigate]
  )

  const toggleForkSelector = useCallback(() => {
    dispatch({
      type: CHAT_STATE_ACTION.SET_SHOW_FORK_SELECTOR,
      payload: !state.showForkSelector,
    })
  }, [state.showForkSelector, dispatch])

  const contextValue: ChatContextValue = {
    state,
    dispatch,
    refetchSidebarChats,
    handleUserSubmit,
    handleRegenerate,
    handleFork,
    handleDelete,
    fetchAvailableForks,
    switchToFork,
    toggleForkSelector,
    handleStopGeneration,
  }

  return (
    <ChatContext.Provider value={state}>
      <ChatDispatchContext.Provider value={dispatch}>
        <ChatContextWithActions.Provider value={contextValue}>
          {children}
        </ChatContextWithActions.Provider>
      </ChatDispatchContext.Provider>
    </ChatContext.Provider>
  )
}

export function useChatContext() {
  const context = useContext(ChatContextWithActions)
  if (!context) {
    throw new Error('useChatContext must be used within a ChatStateProvider')
  }
  return context
}
