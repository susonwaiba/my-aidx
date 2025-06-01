import {
  Dispatch,
  ReactNode,
  createContext,
  useEffect,
  useReducer,
} from 'react'
import type { Chat, Message } from '@generated/prisma'
import type { Project } from '@generated/prisma'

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
    default: {
      return state
    }
  }
}

export const ChatContext = createContext<ChatState>(initialChatState)
export const ChatDispatchContext = createContext<Dispatch<ChatStateAction>>(
  () => {}
)

export type ChatStateProviderProps = {
  initialState?: Partial<ChatState>
  children: ReactNode
}

export function ChatStateProvider({
  initialState,
  children,
}: ChatStateProviderProps) {
  const [state, dispatch] = useReducer(chatStateReducer, {
    ...initialChatState,
    ...initialState,
  })

  useEffect(() => {
    if (initialState) {
      dispatch({
        type: CHAT_STATE_ACTION.SET_STATE,
        payload: initialState,
      })
    }
  }, [initialState])

  return (
    <ChatContext.Provider value={state}>
      <ChatDispatchContext.Provider value={dispatch}>
        {children}
      </ChatDispatchContext.Provider>
    </ChatContext.Provider>
  )
}
