import { useMemo, useRef, useState } from 'react'
import { ArrowUpIcon, PaperclipIcon, SquareIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  PromptInput,
  PromptInputAction,
  PromptInputActions,
} from '@/components/prompt-kit/prompt-input'
import { AtFileAutocompleteTextarea } from '@/components/chat-ui/at-file-autocomplete-textarea'
import CodeHarnessSelector from '@/components/chat-ui/code-harness-selector'
import CodeHarnessModelSelector from '@/components/chat-ui/code-harness-model-selector'
import CodeHarnessThinkingEffortSelector from '@/components/chat-ui/code-harness-thinking-effort-selector'
import { useWebSocketContext } from '@/context/web-socket'
import { useChatSessionContext } from '@/context/chat-session'
import { LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import ChatAddInput from '@/components/chat-ui/chat-add-input'
import { effectiveCodeHarnessForChat } from '@/lib/code-harness-session'

export function CodeInput() {
  const { sendChatMessage, cancelGeneration } = useWebSocketContext()
  const { selectedProject, selectedChat } = useChatSidebarContext()
  const { isGenerating, chatSessionConfig } = useChatSessionContext()
  const [input, setInput] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const uploadInputRef = useRef<HTMLInputElement>(null)

  const configForSend = useMemo(
    () => ({
      ...chatSessionConfig,
      codeHarness: effectiveCodeHarnessForChat(
        selectedChat,
        chatSessionConfig.codeHarness
      ),
    }),
    [chatSessionConfig, selectedChat]
  )

  const handleSubmit = () => {
    if (input.trim() || files.length > 0) {
      sendChatMessage({
        chatId: selectedChat?.id,
        message: input,
        model: chatSessionConfig?.selectedModel || LLM_DEFAULT_MODEL,
        projectId: selectedProject?.id,
        config: configForSend,
      })
      setInput('')
      setFiles([])
    }
  }

  const handleCancelGeneration = () => {
    if (selectedChat?.id) {
      cancelGeneration(selectedChat.id)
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
      isLoading={isGenerating}
      onSubmit={handleSubmit}
      className="w-full"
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

      <AtFileAutocompleteTextarea
        projectId={selectedProject?.id}
        placeholder="Describe the code you want to build... Type @ to tag project files."
      />

      <PromptInputActions className="flex items-center justify-between gap-2 pt-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <CodeHarnessSelector isLoading={isGenerating} />
          <CodeHarnessModelSelector isLoading={isGenerating} />
          <CodeHarnessThinkingEffortSelector isLoading={isGenerating} />
        </div>
        <div className="flex items-center gap-2">
          <ChatAddInput
            isLoading={isGenerating}
            handleFileChange={handleFileChange}
          />
          {isGenerating ? (
            <PromptInputAction tooltip={'Stop generation'}>
              <Button
                variant="default"
                size="icon"
                className="h-8 w-8 rounded-full cursor-pointer"
                onClick={handleCancelGeneration}
              >
                <SquareIcon className="size-5 fill-current" />
              </Button>
            </PromptInputAction>
          ) : (
            <PromptInputAction tooltip={'Send message'}>
              <Button
                variant="default"
                size="icon"
                className={`size-8 rounded-full ${input === '' ? '' : 'cursor-pointer'}`}
                onClick={handleSubmit}
                disabled={input === ''}
              >
                <ArrowUpIcon className="size-5" />
              </Button>
            </PromptInputAction>
          )}
        </div>
      </PromptInputActions>
    </PromptInput>
  )
}
