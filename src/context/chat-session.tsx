import { mergeMessageWithData, replaceMessageWithData } from '@/lib/chat-helper'
import { LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { Message, MessageTool } from '@generated/prisma'
import { createContext, useCallback, useContext, useState } from 'react'

const CHAT_SESSION_CONFIG_STORAGE_KEY = `${process.env.NEXT_PUBLIC_APP_KEY}_chat_session_config`

export enum CodeHarness {
  CLAUDE = 'claude',
  CODEX = 'codex',
  GEMINI = 'gemini',
  OPENCODE = 'opencode',
  CURSOR_AGENT = 'cursor_agent',
}

export enum ChatMode {
  NORMAL = 'normal',
  AGENT = 'agent',
  PLAN = 'plan',
  RESEARCH = 'research',
  ASK = 'ask',
  DEBUG = 'debug',
  TEST = 'test',
  WRITE = 'write',
}

export interface ChatSessionConfig {
  selectedModel?: string
  think?: boolean
  thinkingEffort?: string
  enableTools?: boolean
  allowedTools?: string[]
  codeHarness?: CodeHarness
  /**
   * Code harness CLI model (`auto` or omit = no `--model` / `-m`; harness default).
   */
  codeHarnessModel?: string
  /**
   * Code harness thinking / reasoning override (`auto` or omit = no flag).
   */
  codeHarnessThinkingEffort?: string
  mode?: ChatMode
}

export type ChatSessionMessage = Message & {
  MessageTool?: MessageTool[]
}

export interface ChatSessionContextValue {
  isLoading: boolean
  isGenerating: boolean
  setIsGenerating: (val: boolean) => void
  chatMessages: {
    items: ChatSessionMessage[]
    rowCount: number
  }
  setChatMessages: (data: {
    items: ChatSessionMessage[]
    rowCount: number
  }) => void
  chatSessionConfig: ChatSessionConfig
  setChatSessionConfig: (config: ChatSessionConfig) => void

  appendMessage: (data: Partial<ChatSessionMessage>) => void
  appendSteam: (data: Partial<ChatSessionMessage>) => void

  clearMessageForRegenerate: (messageId: string) => void
  messageLikeUpdated: (data: { messageId: string; likeValue?: number }) => void
  updateMessage: (data: ChatSessionMessage) => void

  showForkSelector: boolean
  toggleForkSelector: () => void
}

export const initialChatSessionContextValue: ChatSessionContextValue = {
  isLoading: true,
  isGenerating: false,
  setIsGenerating: (val: boolean) => {},
  chatMessages: {
    items: [],
    rowCount: 0,
  },
  setChatMessages: (data: { items: Message[]; rowCount: number }) => {},
  chatSessionConfig: {},
  setChatSessionConfig: (config: ChatSessionConfig) => {},

  appendMessage: (data: Partial<ChatSessionMessage>) => {},
  appendSteam: (data: Partial<ChatSessionMessage>) => {},

  clearMessageForRegenerate: (messageId: string) => {},
  messageLikeUpdated: (data: { messageId: string; likeValue?: number }) => {},
  updateMessage: (data: ChatSessionMessage) => {},

  showForkSelector: false,
  toggleForkSelector: () => {},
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
    JSON.parse(
      localStorage.getItem(CHAT_SESSION_CONFIG_STORAGE_KEY) ??
        JSON.stringify({
          selectedModel: LLM_DEFAULT_MODEL,
        } as ChatSessionConfig)
    )
  )
  const [isGenerating, setIsGenerating] = useState(
    initialChatSessionContextValue.isGenerating
  )
  const [isLoading, setIsLoading] = useState(
    initialChatSessionContextValue.isLoading
  )
  const [chatMessages, setChatMessages] = useState(
    initialChatSessionContextValue.chatMessages
  )
  const [showForkSelector, setShowForkSelector] = useState(false)

  const toggleForkSelector = useCallback(() => {
    setShowForkSelector((open) => !open)
  }, [])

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

      const lastMessage = newItems[newItems.length - 1]
      if (lastMessage) {
        if (lastMessage?.id === data.id) {
          newItems[newItems.length - 1] = replaceMessageWithData(
            lastMessage,
            data
          )
          return {
            items: newItems,
            rowCount: prev.rowCount,
          }
        }
      } else {
        const secondLastMessage = newItems[prev.items.length - 2]
        if (secondLastMessage?.id === data.id) {
          newItems[newItems.length - 1] = replaceMessageWithData(
            newItems[newItems.length - 1],
            data
          )
          return {
            items: newItems,
            rowCount: prev.rowCount,
          }
        }
      }

      newItems.push(data)
      return {
        items: newItems,
        rowCount: prev.rowCount + 1,
      }
    })
  }

  const appendSteam = (data: any) => {
    if (data.id) {
      setChatMessages((prev) => {
        const newItems = [...prev.items]
        const lastMessage = newItems[newItems.length - 1]
        if (lastMessage) {
          if (lastMessage?.id === data.id) {
            newItems[newItems.length - 1] = mergeMessageWithData(
              lastMessage,
              data
            )
            return {
              items: newItems,
              rowCount: prev.rowCount,
            }
          } else {
            const secondLastMessage = newItems[prev.items.length - 2]
            if (secondLastMessage?.id === data.id) {
              newItems[newItems.length - 2] = mergeMessageWithData(
                secondLastMessage,
                data
              )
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

  const clearMessageForRegenerate = (messageId: string) => {
    setChatMessages((prev) => {
      const newMessages = { ...prev }
      const index = newMessages.items.findIndex((msg) => msg.id === messageId)
      newMessages.items = newMessages.items.slice(0, index)
      newMessages.rowCount = newMessages.items.length
      return newMessages
    })
  }

  const handleUpdateMessage = (data: ChatSessionMessage) => {
    setChatMessages((prev) => {
      const newItems = prev.items.map((msg) =>
        msg.id === data.id ? { ...msg, ...data } : msg
      )
      return { items: newItems, rowCount: prev.rowCount }
    })
  }

  const handleMessageLikeUpdated = (data: {
    messageId: string
    likeValue?: number
  }) => {
    setChatMessages((prev) => {
      const newMessages = { ...prev }
      const item = newMessages.items.find((msg) => msg.id === data.messageId)
      if (item) {
        item.like = data?.likeValue ?? 0
      }
      return newMessages
    })
  }

  return (
    <ChatSessionContext.Provider
      value={{
        isLoading,
        isGenerating,
        setIsGenerating,
        chatMessages,
        setChatMessages: handleSetChatMessages,
        chatSessionConfig,
        setChatSessionConfig: handleChatSessionConfig,
        appendMessage,
        appendSteam,
        clearMessageForRegenerate,
        messageLikeUpdated: handleMessageLikeUpdated,
        updateMessage: handleUpdateMessage,
        showForkSelector,
        toggleForkSelector,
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
