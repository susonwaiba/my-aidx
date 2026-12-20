import { useMemo, useState } from 'react'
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
import { useAppContext } from '@/context/app'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import ChatAddInput from '@/components/chat-ui/chat-add-input'
import {
  effectiveCodeHarnessForChat,
  harnessModelForHarness,
} from '@/lib/code-harness-session'
import { useFileAttachment } from '@/hooks/use-file-attachment'

export function CodeInput() {
  const { sendChatMessage, cancelGeneration } = useWebSocketContext()
  const { selectedProject, selectedChat } = useChatSidebarContext()
  const { isGenerating, chatSessionConfig } = useChatSessionContext()
  const { defaultModel, availableModels } = useAppContext()
  const [input, setInput] = useState('')
  const { files, handleFileChange, handleRemoveFile, clearFiles } =
    useFileAttachment()

  const configForSend = useMemo(() => {
    const codeHarness = effectiveCodeHarnessForChat(
      selectedChat,
      chatSessionConfig.codeHarness
    )
    return {
      ...chatSessionConfig,
      codeHarness,
      // Drop a model picked for another harness (e.g. from a previous chat).
      codeHarnessModel: harnessModelForHarness(
        chatSessionConfig.codeHarnessModel,
        availableModels,
        codeHarness
      ),
    }
  }, [chatSessionConfig, selectedChat, availableModels])

  const handleSubmit = () => {
    if (input.trim() || files.length > 0) {
      sendChatMessage({
        chatId: selectedChat?.id,
        message: input,
        model: chatSessionConfig?.selectedModel || defaultModel,
        projectId: selectedProject?.id,
        config: configForSend,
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
        placeholder="Ask me anything... Type @ to tag project files."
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
