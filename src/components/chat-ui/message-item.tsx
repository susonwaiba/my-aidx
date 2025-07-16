import { Copy, RotateCcw, GitBranch } from 'lucide-react'
import { MarkdownRenderer } from './markdown-renderer'

interface MessageItemProps {
  message: {
    id?: string
    role: string
    content: string
    createdAt?: Date | string | null
  }
  index: number
  onCopy: (text: string) => void
  onRegenerate: (messageId: string) => void
  onFork: (messageId: string) => void
}

export function MessageItem({ 
  message, 
  index, 
  onCopy, 
  onRegenerate, 
  onFork 
}: MessageItemProps) {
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

  // Use index as fallback ID for streaming messages that don't have IDs
  const messageId = message.id || `temp-${index}`

  const renderMessageContent = () => {
    if (message.role === 'user') {
      return (
        <div className="whitespace-pre-wrap break-words">
          {message.content || ''}
        </div>
      )
    } else {
      // For assistant, tool, and system messages, use markdown renderer
      return <MarkdownRenderer content={message.content || ''} />
    }
  }

  const renderActionButtons = () => {
    const baseButtonClasses = "p-1 rounded transition-colors"
    const userButtonClasses = "hover:bg-primary-foreground/20"
    const assistantButtonClasses = "hover:bg-muted"
    const toolButtonClasses = "hover:bg-blue-200 dark:hover:bg-blue-800"

    const buttonClasses = message.role === 'user' 
      ? `${baseButtonClasses} ${userButtonClasses}`
      : message.role === 'tool'
      ? `${baseButtonClasses} ${toolButtonClasses}`
      : `${baseButtonClasses} ${assistantButtonClasses}`

    return (
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
        <button
          onClick={() => onCopy(message.content || '')}
          className={buttonClasses}
          title="Copy message"
        >
          <Copy className="w-3 h-3" />
        </button>
        {message.role !== 'user' && (
          <>
            <button
              onClick={() => onRegenerate(messageId)}
              className={buttonClasses}
              title="Regenerate"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              onClick={() => onFork(messageId)}
              className={buttonClasses}
              title="Fork conversation"
            >
              <GitBranch className="w-3 h-3" />
            </button>
          </>
        )}
      </div>
    )
  }

  if (message.role === 'user') {
    return (
      <div
        className="flex justify-end animate-in fade-in-0 slide-in-from-bottom-2 duration-500 ease-out"
        style={{
          animationDelay: `${index * 50}ms`,
        }}
      >
        <div className="group rounded-lg px-4 py-3 shadow-sm transition-all duration-300 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 border border-gray-200 dark:border-gray-700">
          {renderMessageContent()}
          <div className="flex items-center justify-between mt-2 gap-2">
            <div className="text-xs text-gray-600 dark:text-gray-400">
              {formatTime(message.createdAt)}
            </div>
            {renderActionButtons()}
          </div>
        </div>
      </div>
    )
  }

  if (message.role === 'assistant') {
    return (
      <div
        className="flex justify-start animate-in fade-in-0 slide-in-from-bottom-2 duration-500 ease-out"
        style={{
          animationDelay: `${index * 50}ms`,
        }}
      >
        <div className="group max-w-full">
          <div className="text-foreground">
            {renderMessageContent()}
          </div>
          <div className="flex items-center justify-between mt-2 gap-2">
            <div className="text-xs text-muted-foreground">
              {formatTime(message.createdAt)}
            </div>
            {renderActionButtons()}
          </div>
        </div>
      </div>
    )
  }

  if (message.role === 'tool') {
    return (
      <div
        className="flex justify-start animate-in fade-in-0 slide-in-from-bottom-2 duration-500 ease-out"
        style={{
          animationDelay: `${index * 50}ms`,
        }}
      >
        <div className="max-w-[80%] rounded-lg px-4 py-3 shadow-sm transition-all duration-300 bg-blue-50 dark:bg-blue-950 text-blue-900 dark:text-blue-100 border border-blue-200 dark:border-blue-800">
          <div className="flex items-start gap-2">
            <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                🔧
              </span>
            </div>
            <div className="flex-1">
              <div className="text-foreground max-w-full">
                {renderMessageContent()}
              </div>
              <div className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                Tool execution result
              </div>
              <div className="flex items-center justify-between mt-2 group">
                <div className="text-xs text-muted-foreground">
                  {formatTime(message.createdAt)}
                </div>
                {renderActionButtons()}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Default case for system or other message types
  return (
    <div
      className="flex justify-start animate-in fade-in-0 slide-in-from-bottom-2 duration-500 ease-out"
      style={{
        animationDelay: `${index * 50}ms`,
      }}
    >
      <div className="max-w-[80%] rounded-lg px-4 py-3 shadow-sm transition-all duration-300 bg-muted text-foreground border border-border/50">
        <div className="text-foreground">
          {renderMessageContent()}
        </div>
        <div className="flex items-center justify-between mt-2 group">
          <div className="text-xs text-muted-foreground">
            {formatTime(message.createdAt)}
          </div>
          {renderActionButtons()}
        </div>
      </div>
    </div>
  )
} 