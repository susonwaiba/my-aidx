import { useChatContext } from '../chat-provider/chat-provider'
import { useEffect, useRef, useState } from 'react'
import { MessageItem } from './message-item'

export function ChatList() {
  const { state, handleRegenerate, handleFork, handleDelete } = useChatContext()
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [showLoading, setShowLoading] = useState(false)

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      // You could add a toast notification here
    } catch (error) {
      console.error('Failed to copy text:', error)
    }
  }

  console.log('ChatList -> messages:', state.messages)

  // Smooth loading indicator transition
  useEffect(() => {
    if (state.isLoading) {
      // Small delay to prevent flickering
      const timer = setTimeout(() => setShowLoading(true), 100)
      return () => clearTimeout(timer)
    } else {
      setShowLoading(false)
    }
  }, [state.isLoading])

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    if (state.shouldAutoScroll) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [state.messages, state.shouldAutoScroll])

  const formatChatDate = (date: Date | string | null | undefined) => {
    if (!date) {
      return 'Unknown date'
    }

    try {
      const dateObj = date instanceof Date ? date : new Date(date)

      // Check if the date is valid
      if (isNaN(dateObj.getTime())) {
        return 'Invalid date'
      }

      const today = new Date()
      const yesterday = new Date(today)
      yesterday.setDate(yesterday.getDate() - 1)

      // Check if it's today
      if (dateObj.toDateString() === today.toDateString()) {
        return 'Today'
      }
      // Check if it's yesterday
      else if (dateObj.toDateString() === yesterday.toDateString()) {
        return 'Yesterday'
      }
      // Check if it's within the last 7 days
      else if (dateObj > new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)) {
        return new Intl.DateTimeFormat('en-US', {
          weekday: 'long',
        }).format(dateObj)
      }
      // Otherwise show the full date
      else {
        return new Intl.DateTimeFormat('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        }).format(dateObj)
      }
    } catch (error) {
      console.error('Error formatting chat date:', error, date)
      return 'Invalid date'
    }
  }

  if (!state.messages || state.messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <div className="text-center text-muted-foreground max-w-md mx-auto px-4">
          <div className="text-2xl font-semibold mb-3">Welcome to AI-DX</div>
          <div className="text-sm leading-relaxed">
            Start a conversation by typing a message below.
          </div>
          <div className="text-sm leading-relaxed">
            I'm here to help you with any questions, coding tasks, or general assistance you might need.
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto pb-26">
      <div className="max-w-3xl mx-auto px-4 space-y-6">
        {/* Chat creation date header */}
        {state.currentChat?.createdAt && (
          <div className="flex justify-center pb-4">
            <div className="inline-flex items-center px-3 py-1 rounded-full bg-muted/50 text-xs text-muted-foreground border border-border/50">
              <span>{formatChatDate(state.currentChat.createdAt)}</span>
            </div>
          </div>
        )}

        {state.messages
          .filter(
            (message) =>
              message &&
              message.content !== undefined &&
              message.content !== null
          )
          .map((message, index) => {
            // Additional validation to ensure message has required properties
            if (!message.role) {
              return null
            }

            return (
              <MessageItem
                key={message.id || `temp-${index}`}
                message={message}
                index={index}
                onCopy={copyToClipboard}
                onRegenerate={handleRegenerate}
                onFork={handleFork}
                onDelete={handleDelete}
              />
            )
          })
          .filter(Boolean)}

        {/* Loading indicator with smooth transition */}
        {showLoading && (
          <div className="flex justify-start animate-in fade-in-0 slide-in-from-bottom-2 duration-300 ease-out">
            <div className="max-w-[80%] rounded-lg px-4 py-3 bg-muted text-foreground border border-border/50 shadow-sm">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-medium text-primary">AI</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-xs">Generating...</span>
                  <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce"></div>
                    <div
                      className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce"
                      style={{ animationDelay: '0.1s' }}
                    ></div>
                    <div
                      className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce"
                      style={{ animationDelay: '0.2s' }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
    </div>
  )
}
