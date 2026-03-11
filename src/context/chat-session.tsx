import { LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { Message, MessageTool } from '@generated/prisma'
import { createContext, useContext, useState } from 'react'

const CHAT_SESSION_CONFIG_STORAGE_KEY = `${process.env.NEXT_PUBLIC_APP_KEY}_chat_session_config`

export interface ChatSessionConfig {
  selectedModel?: string
  think?: boolean
  thinkingEffort?: string
  enableTools?: boolean
  allowedTools?: string[]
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
}

const updateMessageResponseJson = (r1: any, r2: any): any => {
  const r3 = r1
    ? {
        ...r1,
        name: r2?.name ? r2.name : r1.name,
        content: r1.content + r2?.content,
        additional_kwargs: {
          reasoning_content: r2.additional_kwargs?.reasoning_content
            ? r1.additional_kwargs?.reasoning_content +
              r2.additional_kwargs?.reasoning_content
            : r1.additional_kwargs?.reasoning_content,
        },
        response_metadata: r2.response_metadata
          ? r2.response_metadata
          : r1?.response_metadata,
        tool_calls: r2?.tool_calls?.length ? r2.tool_calls : r1.tool_calls,
        tool_call_chunks: r2?.tool_call_chunks?.length
          ? r2.tool_call_chunks
          : r1.tool_call_chunks,
        invalid_tool_calls: r2?.invalid_tool_calls?.length
          ? r2.invalid_tool_calls
          : r1.invalid_tool_calls,
        usage_metadata: r2?.usage_metadata
          ? r2.usage_metadata
          : r1.usage_metadata,
      }
    : r2
  return r3
}

const updateMessageWithData = (message: ChatSessionMessage, data: any) => {
  if (data?.reasoning) {
    if (!message.reasoning) {
      message.reasoning = data?.reasoning
    } else {
      message.reasoning = message.reasoning + data?.reasoning
    }
  }
  if (data?.content) {
    message.content = message.content + data?.content
  }
  if (data?.responseJson) {
    message.responseJson = message.responseJson
      ? updateMessageResponseJson(message?.responseJson, data?.responseJson)
      : data?.responseJson
  }
  if (data?.MessageTool && data?.MessageTool?.length) {
    if (message['MessageTool']) {
      for (const messageTool of data.MessageTool) {
        const alreadyExists = message['MessageTool']?.find(
          (val) => val.id === messageTool.id
        )
        if (!alreadyExists) {
          message['MessageTool'].push(messageTool)
        }
      }
    } else {
      message['MessageTool'] = data?.MessageTool
    }
  }
  return message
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
          newItems[newItems.length - 1].responseJson = data.responseJson
          return {
            items: newItems,
            rowCount: prev.rowCount,
          }
        }
      } else {
        const secondLastMessage = newItems[prev.items.length - 2]
        if (secondLastMessage?.id === data.id) {
          newItems[newItems.length - 1].responseJson = data.responseJson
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
    setIsLoading(false)
  }

  const appendSteam = (data: any) => {
    if (data.id) {
      setChatMessages((prev) => {
        const newItems = [...prev.items]
        const lastMessage = newItems[newItems.length - 1]
        if (lastMessage) {
          if (lastMessage?.id === data.id) {
            newItems[newItems.length - 1] = updateMessageWithData(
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
              newItems[newItems.length - 2] = updateMessageWithData(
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
