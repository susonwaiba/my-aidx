import { Button } from '@/components/ui/button'
import {
  CopyIcon,
  GitForkIcon,
  PencilIcon,
  RefreshCwIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from 'lucide-react'
import { MessageAction, MessageActions } from '@/components/ui/message'
import { ChatUsageContent } from '@/components/chat-ui/chat-usage-content'
import { useWebSocketContext } from '@/context/web-socket'
import { useChatSessionContext } from '@/context/chat-session'
import { LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { copyToClipboard } from '@/lib/browser-helper'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface MessageActionsProps {
  messageId: string
  chatId: string
  content: string
  role: string
  like: number
  isLastMessage: boolean
  isGenerating: boolean
  usage_metadata?: any
  response_metadata?: any
  content_length?: number
  onEdit: () => void
}

export function MessageActionsBar({
  messageId,
  chatId,
  content,
  role,
  like,
  isLastMessage,
  isGenerating,
  usage_metadata,
  response_metadata,
  content_length,
  onEdit,
}: MessageActionsProps) {
  const { regenerateMessage, likeMessage, forkChat } = useWebSocketContext()
  const { chatSessionConfig } = useChatSessionContext()

  const handleCopy = async (text: string) => {
    try {
      const isCopied = await copyToClipboard(text)
      if (isCopied) {
        toast.success('Text copied to clipboard')
      }
    } catch (err: any) {}
  }

  if (isLastMessage && isGenerating) {
    return null
  }

  return (
    <MessageActions
      className={cn(
        '-ml-2.5 flex gap-0 md:opacity-0 transition-opacity duration-150 group-hover:opacity-100',
        isLastMessage && 'opacity-100 md:opacity-100',
        role === 'user' && 'py-2'
      )}
    >
      <MessageAction tooltip="Edit" delayDuration={100}>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full"
          onClick={onEdit}
        >
          <PencilIcon />
        </Button>
      </MessageAction>
      <MessageAction tooltip="Copy" delayDuration={100}>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full"
          onClick={() => handleCopy(content)}
        >
          <CopyIcon />
        </Button>
      </MessageAction>
      {usage_metadata ? (
        <ChatUsageContent
          usage_metadata={usage_metadata}
          response_metadata={response_metadata}
          content_length={content_length ?? 0}
        />
      ) : null}
      {role === 'assistant' ? (
        <>
          <MessageAction tooltip="Like" delayDuration={100}>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              onClick={() => {
                if (like > 0) {
                  likeMessage({
                    chatId,
                    messageId,
                    value: 0,
                  })
                } else {
                  likeMessage({
                    chatId,
                    messageId,
                    value: 1,
                  })
                }
              }}
            >
              <ThumbsUpIcon className={like > 0 ? 'fill-primary' : ''} />
            </Button>
          </MessageAction>
          <MessageAction tooltip="Dislike" delayDuration={100}>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              onClick={() => {
                if (like < 0) {
                  likeMessage({
                    chatId,
                    messageId,
                    value: 0,
                  })
                } else {
                  likeMessage({
                    chatId,
                    messageId,
                    value: -1,
                  })
                }
              }}
            >
              <ThumbsDownIcon className={like < 0 ? 'fill-red-500/50' : ''} />
            </Button>
          </MessageAction>
          <MessageAction tooltip="Fork to new chat" delayDuration={100}>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              onClick={() => {
                forkChat({
                  chatId,
                  messageId,
                })
              }}
            >
              <GitForkIcon className="rotate-180" />
            </Button>
          </MessageAction>
          <MessageAction tooltip="Regenerate" delayDuration={100}>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              onClick={() => {
                regenerateMessage({
                  chatId,
                  messageId,
                  model: chatSessionConfig.selectedModel || LLM_DEFAULT_MODEL,
                  config: chatSessionConfig,
                })
              }}
            >
              <RefreshCwIcon />
            </Button>
          </MessageAction>
        </>
      ) : null}
    </MessageActions>
  )
}
