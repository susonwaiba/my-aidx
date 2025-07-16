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
import { requestGet } from '@/lib/requestHelper'
import { useNavigate } from 'react-router'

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
  selectedModel: undefined,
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
          content: `${lastMessage?.content ?? ''}${action?.payload?.content ?? ''
            }`,
        }
      } else {
        const secondLastIndex = newMessages.length - 2
        const secondLastMessage = newMessages[secondLastIndex]
        if (secondLastMessage?.role === action?.payload?.role) {
          newMessages[secondLastIndex] = {
            ...secondLastMessage,
            ...action.payload,
            content: `${secondLastMessage?.content ?? ''}${action?.payload?.content ?? ''
              }`,
          }
        }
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
      const messageIndex = state.messages.findIndex(msg => msg.id === action.payload)
      if (messageIndex === -1) return state

      return {
        ...state,
        messages: state.messages.slice(0, messageIndex + 1),
      }
    }
    case CHAT_STATE_ACTION.REMOVE_MESSAGE: {
      if (!state.messages) return state
      const messageIndex = state.messages.findIndex(msg => msg.id === action.payload)
      if (messageIndex === -1) return state

      return {
        ...state,
        messages: state.messages.filter(msg => msg.id !== action.payload),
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
  () => { }
)

export type ChatContextValue = {
  state: ChatState
  dispatch: Dispatch<ChatStateAction>
  refreshSidebarChats: () => Promise<void>
  handleUserSubmit: (input: string) => Promise<void>
  fetchChatMessages: (chatId: string) => Promise<void>
  handleRegenerate: (messageId: string) => Promise<void>
  handleFork: (messageId: string) => Promise<void>
  handleDelete: (messageId: string) => Promise<void>
  fetchAvailableForks: (chatId: string) => Promise<void>
  switchToFork: (forkId: string) => Promise<void>
  toggleForkSelector: () => void
  handleStopGeneration: () => void
}

export const ChatContextWithActions = createContext<ChatContextValue>({
  state: initialChatState,
  dispatch: () => { },
  refreshSidebarChats: async () => { },
  handleUserSubmit: async () => { },
  fetchChatMessages: async () => { },
  handleRegenerate: async () => { },
  handleFork: async () => { },
  handleDelete: async () => { },
  fetchAvailableForks: async () => { },
  switchToFork: async () => { },
  toggleForkSelector: () => { },
  handleStopGeneration: () => { },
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

  console.log('ChatStateProvider - Loading from session storage:', {
    savedProjectId,
    initialStateProjectId: initialState?.currentProjectId,
    initialProjectId
  })

  const [state, dispatch] = useReducer(chatStateReducer, {
    ...initialChatState,
    ...initialState,
    currentProjectId: initialProjectId,
  })
  const navigate = useNavigate()
  const messagesRef = useRef<Message[] | undefined>(state.messages)
  const currentSessionIdRef = useRef<string | null>(null)

  // Save selected project to session storage when it changes
  useEffect(() => {
    console.log('ChatStateProvider - Saving to session storage:', state.currentProjectId)
    if (state.currentProjectId) {
      sessionStorage.setItem('selectedProjectId', state.currentProjectId)
    } else {
      sessionStorage.removeItem('selectedProjectId')
    }
  }, [state.currentProjectId])

  const fetchChats = useCallback(async (projectId?: string) => {
    console.log('fetching chats---------------------------------->', { projectId })
    try {
      dispatch({ type: CHAT_STATE_ACTION.SET_SIDEBAR_LOADING, payload: true })
      const params = projectId ? { projectId } : undefined
      const response = await requestGet({ path: '/chats', params })
      console.log('chats response---------------------------------->', response)
      if (response && Array.isArray(response)) {
        dispatch({
          type: CHAT_STATE_ACTION.SET_SIDEBAR_CHATS,
          payload: response,
        })
      }
    } catch (error) {
      console.error('Error fetching chats:', error)
    } finally {
      dispatch({ type: CHAT_STATE_ACTION.SET_SIDEBAR_LOADING, payload: false })
    }
  }, [])

  const fetchChatMessages = useCallback(async (chatId: string) => {
    console.log(
      'fetching chat messages---------------------------------->',
      chatId
    )
    try {
      dispatch({ type: CHAT_STATE_ACTION.SET_LOADING, payload: true })
      const response = await requestGet({
        path: '/chats',
        params: { chatId },
      })
      console.log(
        'chat messages response---------------------------------->',
        response
      )
      if (response && response.messages) {
        dispatch({
          type: CHAT_STATE_ACTION.SET_MESSAGES,
          payload: response.messages,
        })
        dispatch({
          type: CHAT_STATE_ACTION.SET_CURRENT_CHAT,
          payload: response,
        })
        dispatch({
          type: CHAT_STATE_ACTION.SET_CURRENT_CHAT_ID,
          payload: chatId,
        })

        // Update current fork ID
        dispatch({
          type: CHAT_STATE_ACTION.SET_CURRENT_FORK_ID,
          payload: chatId
        })

        if (response.projectId) {
          dispatch({
            type: CHAT_STATE_ACTION.SET_CURRENT_PROJECT_ID,
            payload: response.projectId,
          })
        }
      }
    } catch (error) {
      console.error('Error fetching chat messages:', error)
    } finally {
      dispatch({ type: CHAT_STATE_ACTION.SET_LOADING, payload: false })
    }
  }, [])

  const refreshSidebarChats = useCallback(async () => {
    await fetchChats(state.currentProjectId)
  }, [fetchChats, state.currentProjectId])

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
        model: state.selectedModel || process.env.DEFAULT_MODEL_NAME || '',
        tokenUsage: 0,
        rawResponseJson: null,
        rawToolCallJson: null,
        deletedAt: null,
      }
      dispatch({ type: CHAT_STATE_ACTION.APPEND_MESSAGE, payload: userMessage })

      try {
        const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL
        const url = `${API_BASE_URL}/chats`

        const response = await fetch(url, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: input,
            model: state.selectedModel || process.env.DEFAULT_MODEL_NAME,
            chatId: state.currentChatId,
            projectId: state.currentProjectId,
          }),
        })

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        // Get session ID from response headers
        const sessionId = response.headers.get('X-Session-ID')
        if (sessionId) {
          currentSessionIdRef.current = sessionId
        }

        const reader = response.body?.getReader()
        if (!reader) {
          throw new Error('No response body')
        }

        const decoder = new TextDecoder()
        let buffer = ''

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6))

                switch (data.type) {
                  case 'newChat':
                    // Handle new chat creation
                    dispatch({
                      type: CHAT_STATE_ACTION.SET_CURRENT_CHAT,
                      payload: data.chat,
                    })
                    dispatch({
                      type: CHAT_STATE_ACTION.SET_CURRENT_CHAT_ID,
                      payload: data.chat.id,
                    })
                    // Navigate to the new chat URL
                    navigate(`/c/${data.chat.id}`)
                    // Refresh sidebar chats to include the new chat
                    refreshSidebarChats()
                    break

                  case 'message':
                    // Handle complete message
                    if (data.message) {
                      // Skip messages with undefined content (these are sent by server to avoid sending full content)
                      if (data.message.content === undefined) {
                        break
                      }

                      // If this is a user message, it might be replacing our temporary one
                      if (data.message.role === 'user') {
                        // Remove the temporary message and add the real one
                        const currentMessages = messagesRef.current || []
                        const filteredMessages = currentMessages.filter(
                          (msg) => !msg.id.startsWith('temp-')
                        )
                        dispatch({
                          type: CHAT_STATE_ACTION.SET_MESSAGES,
                          payload: [...filteredMessages, data.message],
                        })
                      } else {
                        dispatch({
                          type: CHAT_STATE_ACTION.APPEND_MESSAGE,
                          payload: data.message,
                        })
                      }
                    }
                    break

                  case 'message_stream':
                    // Handle streaming message content
                    if (data.message) {
                      // Skip messages with undefined content
                      if (data.message.content === undefined) {
                        break
                      }

                      // Add missing fields for streaming messages
                      const streamingMessage = {
                        ...data.message,
                        id: data.message.id || `stream-${Date.now()}-${Math.random()}`,
                        createdAt: data.message.createdAt || new Date(),
                        updatedAt: data.message.updatedAt || new Date(),
                        userId: data.message.userId || '0',
                        chatId: data.message.chatId || state.currentChatId || '',
                        projectId: data.message.projectId || state.currentProjectId || null,
                        model: data.message.model || state.selectedModel || '',
                        tokenUsage: data.message.tokenUsage || 0,
                        rawResponseJson: data.message.rawResponseJson || null,
                        rawToolCallJson: data.message.rawToolCallJson || null,
                        deletedAt: data.message.deletedAt || null,
                      }

                      // For streaming messages, we need to check if we have a message of the same role
                      // and either append a new one or update the last one
                      const currentMessages = messagesRef.current || []
                      const lastMessage = currentMessages[currentMessages.length - 1]

                      // If the last message is of the same role, update it
                      if (lastMessage && lastMessage.role === streamingMessage.role) {
                        dispatch({
                          type: CHAT_STATE_ACTION.UPDATE_LAST_MESSAGE,
                          payload: streamingMessage,
                        })
                      } else {
                        // Otherwise, append a new message
                        dispatch({
                          type: CHAT_STATE_ACTION.APPEND_MESSAGE,
                          payload: streamingMessage,
                        })
                      }
                    }
                    break

                  case 'end':
                    // Handle end of stream
                    dispatch({
                      type: CHAT_STATE_ACTION.SET_LOADING,
                      payload: false,
                    })
                    break
                }
              } catch (error) {
                console.error('Error parsing SSE data:', error)
              }
            }
          }
        }
      } catch (error) {
        console.error('Error submitting chat:', error)
        dispatch({ type: CHAT_STATE_ACTION.SET_LOADING, payload: false })
      } finally {
        // Clean up session ID
        currentSessionIdRef.current = null
      }
    },
    [
      state.selectedModel,
      state.currentChatId,
      state.currentProjectId,
      dispatch,
      refreshSidebarChats,
      navigate,
    ]
  )

  const handleStopGeneration = useCallback(async () => {
    const sessionId = currentSessionIdRef.current
    if (sessionId) {
      try {
        const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL
        const url = `${API_BASE_URL}/chats`

        await fetch(url, {
          method: 'DELETE',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ sessionId }),
        })

        console.log('Generation cancellation request sent')
      } catch (error) {
        console.error('Error sending cancellation request:', error)
      }
    }
    
    // Reset loading state immediately
    dispatch({ type: CHAT_STATE_ACTION.SET_LOADING, payload: false })
    currentSessionIdRef.current = null
  }, [])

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
    fetchChats(state.currentProjectId)
  }, [fetchChats, state.currentProjectId])

  const handleRegenerate = useCallback(async (messageId: string) => {
    if (!state.messages) return

    // Find the message to regenerate
    const messageIndex = state.messages.findIndex(msg => msg.id === messageId)
    if (messageIndex === -1) return

    const message = state.messages[messageIndex]

    // Only regenerate assistant and tool messages
    if (message.role !== 'assistant' && message.role !== 'tool') return

    // Find the user message that preceded this AI response
    let userMessageIndex = messageIndex - 1
    while (userMessageIndex >= 0 && state.messages[userMessageIndex].role !== 'user') {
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
  }, [state.messages, handleUserSubmit, dispatch])

  const handleFork = useCallback(async (messageId: string) => {
    if (!state.messages || !state.currentChatId) return

    // Find the message to fork from
    const messageIndex = state.messages.findIndex(msg => msg.id === messageId)
    if (messageIndex === -1) return

    try {
      const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL
      const url = `${API_BASE_URL}/chats/fork`

      const response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chatId: state.currentChatId,
          messageId: messageId,
          projectId: state.currentProjectId,
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const forkedChat = await response.json()

      // Navigate to the new forked chat
      navigate(`/c/${forkedChat.id}`)

      // Refresh sidebar chats to include the new fork
      refreshSidebarChats()
    } catch (error) {
      console.error('Error creating fork:', error)
    }
  }, [state.messages, state.currentChatId, state.currentProjectId, navigate, refreshSidebarChats])

  const handleDelete = useCallback(async (messageId: string) => {
    if (!state.messages) return

    try {
      const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL
      const url = `${API_BASE_URL}/messages?messageId=${messageId}`

      const response = await fetch(url, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      // Remove the message from the local state
      dispatch({
        type: CHAT_STATE_ACTION.REMOVE_MESSAGE,
        payload: messageId,
      })

      // Refresh sidebar chats to update any chat metadata
      refreshSidebarChats()
    } catch (error) {
      console.error('Error deleting message:', error)
    }
  }, [state.messages, dispatch, refreshSidebarChats])

  const fetchAvailableForks = useCallback(async (chatId: string) => {
    try {
      const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL
      const url = `${API_BASE_URL}/chats/${chatId}/forks`

      const response = await fetch(url, {
        method: 'GET',
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const forks = await response.json()
      dispatch({ type: CHAT_STATE_ACTION.SET_AVAILABLE_FORKS, payload: forks })
    } catch (error) {
      console.error('Error fetching forks:', error)
    }
  }, [dispatch])

  const switchToFork = useCallback(async (forkId: string) => {
    try {
      navigate(`/c/${forkId}`)

      // Update current fork ID
      dispatch({ type: CHAT_STATE_ACTION.SET_CURRENT_FORK_ID, payload: forkId })

      // Hide fork selector
      dispatch({ type: CHAT_STATE_ACTION.SET_SHOW_FORK_SELECTOR, payload: false })
    } catch (error) {
      console.error('Error switching to fork:', error)
    }
  }, [dispatch, navigate])

  const toggleForkSelector = useCallback(() => {
    dispatch({
      type: CHAT_STATE_ACTION.SET_SHOW_FORK_SELECTOR,
      payload: !state.showForkSelector
    })
  }, [state.showForkSelector, dispatch])

  const contextValue: ChatContextValue = {
    state,
    dispatch,
    refreshSidebarChats,
    handleUserSubmit,
    fetchChatMessages,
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
