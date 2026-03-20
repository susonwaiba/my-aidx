import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  PromptInput,
  PromptInputActions,
  PromptInputTextarea,
} from '@/components/prompt-kit/prompt-input'
import { useWebSocketContext } from '@/context/web-socket'
import { useChatSessionContext } from '@/context/chat-session'

export interface ChatSimpleInputProps {
  defaultValue?: string
  chatId: string
  messageId: string
  onCancel?: () => void
}

function editBaselineToString(value: unknown) {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    return value
      .map((block: unknown) =>
        typeof block === 'string'
          ? block
          : block &&
              typeof block === 'object' &&
              'text' in block &&
              typeof (block as { text?: unknown }).text === 'string'
            ? (block as { text: string }).text
            : ''
      )
      .join('')
  }
  return String(value)
}

export function ChatSimpleInput(props: ChatSimpleInputProps) {
  const { editMessage } = useWebSocketContext()
  const { isGenerating } = useChatSessionContext()
  const [input, setInput] = useState(() =>
    editBaselineToString(props.defaultValue)
  )

  const handleSubmit = () => {
    const text = String(input)
    if (!text.trim()) {
      props.onCancel?.()
      return
    }
    const baseline = editBaselineToString(props.defaultValue)
    if (text !== baseline) {
      const sent = editMessage({
        chatId: props.chatId,
        messageId: props.messageId,
        content: text,
      })
      if (!sent) return
    }
    props.onCancel?.()
  }

  return (
    <PromptInput
      value={input}
      onValueChange={setInput}
      isLoading={isGenerating}
      onSubmit={handleSubmit}
      className="w-full"
    >
      <PromptInputTextarea placeholder="Ask me anything..." />

      <PromptInputActions className="flex items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-1"></div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (props.onCancel) {
                props.onCancel()
              }
            }}
          >
            Cancel
          </Button>
          <Button type="button" variant="default" onClick={handleSubmit}>
            Save
          </Button>
        </div>
      </PromptInputActions>
    </PromptInput>
  )
}
