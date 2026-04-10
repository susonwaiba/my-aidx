import React, { useState } from 'react'
import { useChatSessionContext } from '@/context/chat-session'
import { ChatMessage } from '@/components/chat-ui/chat-message'

export interface ChatListProps {
  loaderComponent?: React.ReactNode | React.ReactNode
}

export function ChatList(props: ChatListProps) {
  const [messageEditIds, setMessageEditIds] = useState<string[]>([])
  const { isLoading, chatMessages, isGenerating } = useChatSessionContext()

  const handleEdit = (messageId: string) => {
    if (!messageEditIds.includes(messageId)) {
      setMessageEditIds((prev) => {
        const newIds = [...prev]
        newIds.push(messageId)
        return newIds
      })
    }
  }

  const handleCancelEdit = (messageId: string) => {
    setMessageEditIds((prev) => {
      const newIds = [...prev]
      return newIds.filter((id) => id !== messageId)
    })
  }

  return (
    <>
      {isLoading ? props.loaderComponent : null}
      {chatMessages?.items.map((message, index) => {
        const isLastMessage = index + 1 === chatMessages?.rowCount
        return (
          <ChatMessage
            key={`msg-${message.id}-${index}`}
            message={message}
            isLastMessage={isLastMessage}
            isGenerating={isGenerating}
            isEditing={messageEditIds.includes(message.id)}
            onEdit={() => handleEdit(message.id)}
            onCancelEdit={() => handleCancelEdit(message.id)}
            // hideAssistantProfile={
            //   index > 0 &&
            //   chatMessages.items[index - 1]?.role === 'assistant' &&
            //   message.role === 'assistant'
            //     ? true
            //     : false
            // }
          />
        )
      })}
    </>
  )
}
