import { useRef, useState } from 'react'
import {
  ArrowUpIcon,
  PaperclipIcon,
  PlusIcon,
  SquareIcon,
  XIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  PromptInput,
  PromptInputAction,
  PromptInputActions,
  PromptInputTextarea,
} from '@/components/prompt-kit/prompt-input'
import ModelSelector from '@/components/chat-ui/model-selector'
import ChatSessionConfig from '@/components/chat-ui/chat-session-config'
import { useWebSocketContext } from '@/context/web-socket'
import { useChatSessionContext } from '@/context/chat-session'
import { LLM_DEFAULT_MODEL } from '@/lib/llmConfig'

export function ChatInput() {
  const { sendChatMessage } = useWebSocketContext()
  const { selectedChat, chatSessionConfig } = useChatSessionContext()
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const uploadInputRef = useRef<HTMLInputElement>(null)

  const handleSubmit = () => {
    if (input.trim() || files.length > 0) {
      setIsLoading(true)
      sendChatMessage({
        chatId: selectedChat?.id,
        message: input,
        model: chatSessionConfig?.selectedModel || LLM_DEFAULT_MODEL,
      })
      setIsLoading(false)
      setInput('')
      setFiles([])
    }
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      const newFiles = Array.from(event.target.files)
      setFiles((prev) => [...prev, ...newFiles])
    }
  }

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
    if (uploadInputRef?.current) {
      uploadInputRef.current.value = ''
    }
  }

  return (
    <PromptInput
      value={input}
      onValueChange={setInput}
      isLoading={isLoading}
      onSubmit={handleSubmit}
      className="w-full max-w-(--breakpoint-md)"
    >
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 pb-2">
          {files.map((file, index) => (
            <div
              key={index}
              className="bg-secondary flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
              onClick={(e) => e.stopPropagation()}
            >
              <PaperclipIcon className="size-4" />
              <span className="max-w-[120px] truncate">{file.name}</span>
              <button
                onClick={() => handleRemoveFile(index)}
                className="hover:bg-secondary/50 rounded-full p-1"
              >
                <XIcon className="size-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <PromptInputTextarea autoFocus placeholder="Ask me anything..." />

      <PromptInputActions className="flex items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-2">
          <PromptInputAction tooltip="Add">
            <label className="hover:bg-secondary-foreground/10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-2xl">
              <PlusIcon className="size-5" />
            </label>
          </PromptInputAction>
          <PromptInputAction tooltip="Attach files">
            <label
              htmlFor="file-upload"
              className="hover:bg-secondary-foreground/10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-2xl"
            >
              <input
                type="file"
                multiple
                onChange={handleFileChange}
                className="hidden"
                id="file-upload"
              />
              <PaperclipIcon className="size-5" />
            </label>
          </PromptInputAction>
          <div className="flex items-center">
            <ChatSessionConfig isLoading={isLoading} />
            <ModelSelector isLoading={isLoading} />
          </div>
        </div>

        <PromptInputAction
          tooltip={isLoading ? 'Stop generation' : 'Send message'}
        >
          <Button
            variant="default"
            size="icon"
            className="h-8 w-8 rounded-full"
            onClick={handleSubmit}
          >
            {isLoading ? (
              <SquareIcon className="size-5 fill-current" />
            ) : (
              <ArrowUpIcon className="size-5" />
            )}
          </Button>
        </PromptInputAction>
      </PromptInputActions>
    </PromptInput>
  )
}
