import { MessageAvatar } from '@/components/ui/message'
import { ChatSimpleInput } from '@/components/chat-ui/chat-simple-input'
import { LLM_CONFIGS } from '@/lib/llmConfig'
import { formatDateTime } from '@/lib/formatters'

interface MessageEditFormProps {
  assistantProfile?: React.ReactNode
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

export function MessageEditForm({
  assistantProfile,
  message,
  onCancel,
}: MessageEditFormProps) {
  return (
    <div className="w-full">
      {assistantProfile}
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
