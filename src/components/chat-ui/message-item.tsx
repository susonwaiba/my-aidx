import { Copy, RotateCcw, GitBranch, Trash2 } from 'lucide-react'
import { MarkdownRenderer } from './markdown-renderer'
import { ToolCall } from './tool-call'
import { CodeHarnessIcon } from '@/components/chat-ui/code-harness-icon'
import { LLM_CONFIGS } from '@/lib/llmConfig'
import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { CopyToClipboard } from '@/components/common/copy-to-clipboard'

interface MessageItemProps {
  message: {
    id?: string
    chatId?: string
    projectId?: string | null
    role: string
    model?: string
    content: string
    tokenUsage?: number
    createdAt?: Date | string | null
    rawResponseJson?: string | null
    rawToolCallJson?: string | null
    /** Chat harness key (e.g. `claude`) when rendering code-harness replies */
    codeHarness?: string | null
  }
  index: number
  onRegenerate: (messageId: string) => void
  onFork: (messageId: string) => void
  onDelete: (messageId: string) => void
}

export function MessageItem({
  message,
  index,
  onRegenerate,
  onFork,
  onDelete,
}: MessageItemProps) {
  const [showForkDialog, setShowForkDialog] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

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

  const getModelName = (model: string) => {
    if (LLM_CONFIGS[model] && LLM_CONFIGS[model]?.name) {
      return LLM_CONFIGS[model]?.name
    }
    return model
  }

  const harnessIcon = (
    <CodeHarnessIcon
      harnessId={message.codeHarness ?? undefined}
      className="size-3.5"
    />
  )

  const getToolCallFromMessage = (message: any) => {
    if (!message.rawResponseJson) return null

    try {
      const rawResponse = JSON.parse(message.rawResponseJson)
      if (rawResponse?.toolCall) {
        return rawResponse.toolCall
      }
    } catch (error) {
      console.error('Error parsing tool call from message:', error)
    }
    return null
  }

  // Use index as fallback ID for streaming messages that don't have IDs
  const messageId = message.id || `temp-${index}`

  const handleForkConfirm = () => {
    onFork(messageId)
    setShowForkDialog(false)
  }

  const handleDeleteConfirm = () => {
    onDelete(messageId)
    setShowDeleteDialog(false)
  }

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
    const baseButtonClasses = 'p-1 rounded transition-colors'
    const userButtonClasses = 'hover:bg-primary-foreground/20'
    const assistantButtonClasses = 'hover:bg-muted'
    const toolButtonClasses = 'hover:bg-blue-200 dark:hover:bg-blue-800'

    const buttonClasses =
      message.role === 'user'
        ? `${baseButtonClasses} ${userButtonClasses}`
        : message.role === 'tool'
          ? `${baseButtonClasses} ${toolButtonClasses}`
          : `${baseButtonClasses} ${assistantButtonClasses}`

    return (
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
        <CopyToClipboard text={message.content || ''} />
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
              onClick={() => setShowForkDialog(true)}
              className={buttonClasses}
              title="Fork conversation"
            >
              <GitBranch className="w-3 h-3" />
            </button>
          </>
        )}
        <button
          onClick={() => setShowDeleteDialog(true)}
          className={`${buttonClasses} hover:bg-red-200 dark:hover:bg-red-800`}
          title="Delete message"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    )
  }

  if (message.role === 'user') {
    return (
      <>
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
                <span>{formatTime(message.createdAt)}</span>
                <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  {message.tokenUsage ? ` - ${message.tokenUsage} tokens` : ''}
                </span>
              </div>
              {renderActionButtons()}
            </div>
          </div>
        </div>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Message</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this message? This action cannot
                be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteConfirm}
                className="bg-red-600 hover:bg-red-700"
              >
                Delete Message
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    )
  }

  if (message.role === 'assistant') {
    return (
      <>
        <div
          className="flex justify-start"
          style={{
            animationDelay: `${index * 50}ms`,
          }}
        >
          <div className="group max-w-full">
            <div className="text-foreground">{renderMessageContent()}</div>
            <div className="flex items-center justify-between mt-2 gap-2">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
                {harnessIcon}
                <span>{formatTime(message.createdAt)}</span>
                <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  {message.model
                    ? ` - ${getModelName(message.model ?? '')}`
                    : ''}
                </span>
                <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  {message.tokenUsage ? ` - ${message.tokenUsage} tokens` : ''}
                </span>
              </div>
              {renderActionButtons()}
            </div>
          </div>
        </div>

        {/* Fork Confirmation Dialog */}
        <AlertDialog open={showForkDialog} onOpenChange={setShowForkDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Fork Conversation</AlertDialogTitle>
              <AlertDialogDescription>
                This will create a new conversation branch starting from this
                message. The new conversation will include all messages up to
                this point.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleForkConfirm}>
                Fork Conversation
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Message</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this message? This action cannot
                be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteConfirm}
                className="bg-red-600 hover:bg-red-700"
              >
                Delete Message
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    )
  }

  if (message.role === 'tool') {
    const toolCall = getToolCallFromMessage(message)

    return (
      <>
        <div
          className="max-w-full group flex flex-col items-baseline gap-2"
          style={{
            animationDelay: `${index * 50}ms`,
          }}
        >
          {toolCall && <ToolCall toolCall={toolCall} />}
          <div className="max-w-full rounded-lg transition-all duration-300 text-blue-900 dark:text-blue-100">
            <div className="flex-1">
              <div className="text-xs text-blue-600 dark:text-blue-400 py-4">
                Tool execution result:-
              </div>
              <div className="text-foreground max-w-full">
                {renderMessageContent()}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between mt-2 gap-2">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
              {harnessIcon}
              <span>{formatTime(message.createdAt)}</span>
              <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                {message.model ? ` - ${getModelName(message.model ?? '')}` : ''}
              </span>
              <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                {message.tokenUsage ? ` - ${message.tokenUsage} tokens` : ''}
              </span>
            </div>
            {renderActionButtons()}
          </div>
        </div>

        {/* Fork Confirmation Dialog */}
        <AlertDialog open={showForkDialog} onOpenChange={setShowForkDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Fork Conversation</AlertDialogTitle>
              <AlertDialogDescription>
                This will create a new conversation branch starting from this
                message. The new conversation will include all messages up to
                this point.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleForkConfirm}>
                Fork Conversation
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Message</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this message? This action cannot
                be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteConfirm}
                className="bg-red-600 hover:bg-red-700"
              >
                Delete Message
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    )
  }

  // Default case for system or other message types
  return (
    <>
      <div
        className="flex justify-start animate-in fade-in-0 slide-in-from-bottom-2 duration-500 ease-out"
        style={{
          animationDelay: `${index * 50}ms`,
        }}
      >
        <div className="max-w-[80%] rounded-lg px-4 py-3 shadow-sm transition-all duration-300 bg-muted text-foreground border border-border/50">
          <div className="text-foreground">{renderMessageContent()}</div>
          <div className="flex items-center justify-between mt-2 group">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
              {harnessIcon}
              <span>{formatTime(message.createdAt)}</span>
              <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                {message.model ? ` - ${getModelName(message.model ?? '')}` : ''}
              </span>
              <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                {message.tokenUsage ? ` - ${message.tokenUsage} tokens` : ''}
              </span>
            </div>
            {renderActionButtons()}
          </div>
        </div>
      </div>

      {/* Fork Confirmation Dialog */}
      <AlertDialog open={showForkDialog} onOpenChange={setShowForkDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Fork Conversation</AlertDialogTitle>
            <AlertDialogDescription>
              This will create a new conversation branch starting from this
              message. The new conversation will include all messages up to this
              point.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleForkConfirm}>
              Fork Conversation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Message</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this message? This action cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete Message
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

