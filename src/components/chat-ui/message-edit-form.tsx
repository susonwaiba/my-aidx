import { MessageAvatar } from '@/components/ui/message'
import { ChatSimpleInput } from '@/components/chat-ui/chat-simple-input'
import { LLM_CONFIGS } from '@/lib/llmConfig'
import { formatDateTime } from '@/lib/formatters'

interface MessageEditFormProps {
  message: {
    id: string
    chatId: string
    role: string
    content: string
    model?: string
    createdAt: Date
    responseJson?: any
  }
  onCancel: () => void
}

export function MessageEditForm({ message, onCancel }: MessageEditFormProps) {
  return (
    <div className="w-full">
      {message.role === 'assistant' ? (
        <div className="flex items-center gap-2 mb-2">
          <div>
            <MessageAvatar src="#" alt="AI Assistant" fallback="AI" />
          </div>
          <div className="text-md font-semibold">
            {message.model && LLM_CONFIGS[message.model]
              ? LLM_CONFIGS[message.model].name
              : message.model}
          </div>
          <div className="text-xs text-muted-foreground md:hidden group-hover:inline text-right pt-1">
            {formatDateTime(message.createdAt)}
          </div>
        </div>
      ) : null}
      <ChatSimpleInput
        chatId={message.chatId}
        messageId={message.id}
        defaultValue={
          message.role === 'assistant'
            ? ((message?.responseJson as any)?.content ?? message.content)
            : message.content
        }
        onCancel={onCancel}
      />
    </div>
  )
}
