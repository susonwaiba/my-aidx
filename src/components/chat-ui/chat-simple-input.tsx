import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  PromptInput,
  PromptInputActions,
  PromptInputTextarea,
} from '@/components/prompt-kit/prompt-input'
import { useWebSocketContext } from '@/context/web-socket'
import { useChatSessionContext } from '@/context/chat-session'
import { LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { useChatSidebarContext } from '@/context/chat-sidebar'

export interface ChatSimpleInputProps {
  defaultValue?: string
  onCancel?: () => void
}

export function ChatSimpleInput(props: ChatSimpleInputProps) {
  const { sendChatMessage } = useWebSocketContext()
  const { selectedProject, selectedChat } = useChatSidebarContext()
  const { isGenerating, chatSessionConfig } = useChatSessionContext()
  const [input, setInput] = useState(props.defaultValue ?? '')

  const handleSubmit = () => {
    if (input.trim()) {
      // sendChatMessage({
      //   chatId: selectedChat?.id,
      //   message: input,
      //   model: chatSessionConfig?.selectedModel || LLM_DEFAULT_MODEL,
      //   projectId: selectedProject?.id,
      // })
      setInput('')
    }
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
            variant="outline"
            onClick={() => {
              if (props.onCancel) {
                props.onCancel()
              }
            }}
          >
            Cancel
          </Button>
          <Button variant="default" onClick={handleSubmit}>
            Save
          </Button>
        </div>
      </PromptInputActions>
    </PromptInput>
  )
}
