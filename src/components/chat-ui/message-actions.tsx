import { Button } from '@/components/ui/button'
import {
  GitForkIcon,
  PencilIcon,
  RefreshCwIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from 'lucide-react'
import { MessageAction, MessageActions } from '@/components/prompt-kit/message'
import { ChatUsageContent } from '@/components/chat-ui/chat-usage-content'
import { useWebSocketContext } from '@/context/web-socket'
import { useChatSessionContext } from '@/context/chat-session'
import { useAppContext } from '@/context/app'
import { cn } from '@/lib/utils'
import { CopyToClipboard } from '@/components/common/copy-to-clipboard'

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
  canBeForked?: boolean
  canRegenerate?: boolean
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
  canBeForked,
  canRegenerate,
}: MessageActionsProps) {
  const { regenerateMessage, likeMessage, forkChat } = useWebSocketContext()
  const { chatSessionConfig } = useChatSessionContext()
  const { defaultModel } = useAppContext()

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
        <CopyToClipboard text={content} className="rounded-full" />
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
              <ThumbsDownIcon className={like < 0 ? 'fill-red-500/80' : ''} />
            </Button>
          </MessageAction>
          {canBeForked ? (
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
          ) : null}
          {canRegenerate ? (
            <MessageAction tooltip="Regenerate" delayDuration={100}>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full"
                onClick={() => {
                  regenerateMessage({
                    chatId,
                    messageId,
                    model: chatSessionConfig.selectedModel || defaultModel,
                    config: chatSessionConfig,
                  })
                }}
              >
                <RefreshCwIcon />
              </Button>
            </MessageAction>
          ) : null}
        </>
      ) : null}
    </MessageActions>
  )
}
