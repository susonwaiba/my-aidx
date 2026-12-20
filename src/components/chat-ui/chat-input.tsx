import { useState } from 'react'
import { ArrowUpIcon, PaperclipIcon, SquareIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  PromptInput,
  PromptInputAction,
  PromptInputActions,
} from '@/components/prompt-kit/prompt-input'
import { AtFileAutocompleteTextarea } from '@/components/chat-ui/at-file-autocomplete-textarea'
import ModelSelector from '@/components/chat-ui/model-selector'
import { useWebSocketContext } from '@/context/web-socket'
import { useChatSessionContext } from '@/context/chat-session'
import { useAppContext } from '@/context/app'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import ChatAddInput from '@/components/chat-ui/chat-add-input'
import { ProjectType } from '@/lib/project-type'
import { useFileAttachment } from '@/hooks/use-file-attachment'
import ModeSelector from '@/components/chat-ui/mode-selector'
import { ThinkingSelector } from '@/components/chat-ui/thinking-selector'

export function ChatInput() {
  const { sendChatMessage, cancelGeneration } = useWebSocketContext()
  const { selectedProject, selectedChat } = useChatSidebarContext()
  const { isGenerating, chatSessionConfig } = useChatSessionContext()
  const { defaultModel } = useAppContext()
  const [input, setInput] = useState('')
  const { files, handleFileChange, handleRemoveFile, clearFiles } =
    useFileAttachment()

  const handleSubmit = () => {
    if (input.trim() || files.length > 0) {
      sendChatMessage({
        chatId: selectedChat?.id,
        message: input,
        model: chatSessionConfig?.selectedModel || defaultModel,
        projectId: selectedProject?.id,
        config: chatSessionConfig,
      })
      setInput('')
      clearFiles()
    }
  }

  const handleCancelGeneration = () => {
    if (selectedChat?.id) {
      cancelGeneration(selectedChat.id)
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
        placeholder={`Ask me anything...${selectedProject?.type === ProjectType.LOCAL ? ' Type @ to tag project files.' : ''}`}
      />

      <PromptInputActions className="flex items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-1">
          <ModeSelector isLoading={isGenerating} />
          <ModelSelector isLoading={isGenerating} />
          <ThinkingSelector />
        </div>
        <div className="flex items-center gap-2">
          <ChatAddInput
            isLoading={isGenerating}
            onFileChange={handleFileChange}
          />
          {isGenerating ? (
            <PromptInputAction delayDuration={1000} tooltip={'Stop generation'}>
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
            <PromptInputAction delayDuration={2000} tooltip={'Send message'}>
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
