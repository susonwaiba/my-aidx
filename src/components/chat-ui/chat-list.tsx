import { useChatContext } from '../chat-provider/chat-provider'
import { useEffect, useRef, useState } from 'react'
import { Copy, RotateCcw, GitBranch } from 'lucide-react'

export function ChatList() {
  const { state, handleRegenerate, handleFork } = useChatContext()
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

  const formatTime = (date: Date | string | null | undefined) => {
    if (!date) {
      return 'Unknown time'
    }

    try {
      const dateObj = date instanceof Date ? date : new Date(date)

      // Check if the date is valid
      if (isNaN(dateObj.getTime())) {
        return 'Invalid time'
      }

      return new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(dateObj)
    } catch (error) {
      console.error('Error formatting date:', error, date)
      return 'Invalid time'
    }
  }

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
          <div className="text-2xl font-semibold mb-3">Welcome to AIDX</div>
          <div className="text-sm leading-relaxed">
            Start a conversation by typing a message below. I'm here to help you
            with any questions, coding tasks, or general assistance you might
            need.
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
            
            // Use index as fallback ID for streaming messages that don't have IDs
            const messageId = message.id || `temp-${index}`

            return (
              <div
                key={messageId}
                className={`flex ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                } animate-in fade-in-0 slide-in-from-bottom-2 duration-500 ease-out`}
                style={{
                  animationDelay: `${index * 50}ms`,
                }}
              >
                {message.role === 'user' ? (
                  <div
                    className="group max-w-[80%] rounded-lg px-4 py-3 shadow-sm transition-all duration-300 bg-primary text-primary-foreground"
                  >
                    <div className="whitespace-pre-wrap break-words">
                      {message.content || ''}
                    </div>
                    <div className="flex items-center justify-between mt-2 gap-2">
                      <div className="text-xs text-primary-foreground/70">
                        {formatTime(message.createdAt)}
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          onClick={() => copyToClipboard(message.content || '')}
                          className="p-1 hover:bg-primary-foreground/20 rounded transition-colors"
                          title="Copy message"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : message.role === 'assistant' ? (
                  <div className="group max-w-[80%]">
                    <div className="whitespace-pre-wrap break-words text-foreground">
                      {message.content || ''}
                    </div>
                    <div className="flex items-center justify-between mt-2 gap-2">
                      <div className="text-xs text-muted-foreground">
                        {formatTime(message.createdAt)}
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          onClick={() => copyToClipboard(message.content || '')}
                          className="p-1 hover:bg-muted rounded transition-colors"
                          title="Copy message"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleRegenerate(messageId)}
                          className="p-1 hover:bg-muted rounded transition-colors"
                          title="Regenerate"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleFork(messageId)}
                          className="p-1 hover:bg-muted rounded transition-colors"
                          title="Fork conversation"
                        >
                          <GitBranch className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : message.role === 'tool' ? (
                  <div
                    className="max-w-[80%] rounded-lg px-4 py-3 shadow-sm transition-all duration-300 bg-blue-50 dark:bg-blue-950 text-blue-900 dark:text-blue-100 border border-blue-200 dark:border-blue-800"
                  >
                    <div className="flex items-start gap-2">
                      <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                          🔧
                        </span>
                      </div>
                      <div className="flex-1">
                        <div className="whitespace-pre-wrap break-words">
                          {message.content || ''}
                        </div>
                        <div className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                          Tool execution result
                        </div>
                        <div className="flex items-center justify-between mt-2 group">
                          <div className="text-xs text-muted-foreground">
                            {formatTime(message.createdAt)}
                          </div>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <button
                              onClick={() => copyToClipboard(message.content || '')}
                              className="p-1 hover:bg-blue-200 dark:hover:bg-blue-800 rounded transition-colors"
                              title="Copy message"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleRegenerate(messageId)}
                              className="p-1 hover:bg-blue-200 dark:hover:bg-blue-800 rounded transition-colors"
                              title="Regenerate"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleFork(messageId)}
                              className="p-1 hover:bg-blue-200 dark:hover:bg-blue-800 rounded transition-colors"
                              title="Fork conversation"
                            >
                              <GitBranch className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className="max-w-[80%] rounded-lg px-4 py-3 shadow-sm transition-all duration-300 bg-muted text-foreground border border-border/50"
                  >
                    <div className="whitespace-pre-wrap break-words">
                      {message.content || ''}
                    </div>
                    <div className="flex items-center justify-between mt-2 group">
                      <div className="text-xs text-muted-foreground">
                        {formatTime(message.createdAt)}
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          onClick={() => copyToClipboard(message.content || '')}
                          className="p-1 hover:bg-muted-foreground/20 rounded transition-colors"
                          title="Copy message"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleRegenerate(messageId)}
                          className="p-1 hover:bg-muted-foreground/20 rounded transition-colors"
                          title="Regenerate"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleFork(messageId)}
                          className="p-1 hover:bg-muted-foreground/20 rounded transition-colors"
                          title="Fork conversation"
                        >
                          <GitBranch className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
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
