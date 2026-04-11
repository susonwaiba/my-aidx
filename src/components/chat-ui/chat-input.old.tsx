import { useSidebar } from '@/components/ui/sidebar'
import ModelSelector from '@/components/chat-ui/model-selector'
import { useEffect, useRef, useState } from 'react'
import ToolSelector from '@/components/chat-ui/chat-session-config'
import { SendIcon, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useWebSocketContext } from '@/context/web-socket'
import { useChatSidebarContext } from '@/context/chat-sidebar'

export type ChatInputProps = {
  initialInput?: string
  externalTextareaRef?: React.RefObject<HTMLTextAreaElement>
  isLoading?: boolean
  onSubmit?: (input: string) => void
}

export function ChatInput({
  initialInput,
  externalTextareaRef,
  isLoading,
  onSubmit,
}: ChatInputProps) {
  const { state: sidebarState, isMobile } = useSidebar()
  const { cancelGeneration } = useWebSocketContext()
  const { selectedChat } = useChatSidebarContext()
  const handleStopGeneration = () => {
    if (selectedChat?.id) {
      cancelGeneration(selectedChat.id)
    }
  }
  const [input, setInput] = useState(initialInput ?? '')
  const internalTextareaRef = useRef<HTMLTextAreaElement>(null)
  const textareaRef = externalTextareaRef || internalTextareaRef

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current
    if (textarea) {
      textarea.style.height = 'auto'
      const newHeight = Math.min(textarea.scrollHeight, 400) // Max height of 400px
      textarea.style.height = `${newHeight}px`
    }
  }, [input, textareaRef])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter') {
      if (e.shiftKey) {
        // Allow new line with Shift+Enter
        return
      }
      // Send message with Enter
      e.preventDefault()
      handleSubmit(e)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isLoading) return
    onSubmit?.(input.trim())
    setInput('')
  }

  const handleStop = (e: React.FormEvent) => {
    e.preventDefault()
    handleStopGeneration()
  }

  // Update input when initialInput changes
  useEffect(() => {
    setInput(initialInput ?? '')
  }, [initialInput])

  return (
    <div
      className={`fixed bottom-0 z-10 px-4 ${sidebarState === 'expanded' && !isMobile ? 'right-0 ml-(--sidebar-width)' : 'left-0 ml-0'} transition-all duration-300 print:hidden`}
      style={{
        width:
          sidebarState === 'expanded' && !isMobile
            ? 'calc(100% - var(--sidebar-width))'
            : '100%',
      }}
    >
      <div className="bg-border/50 backdrop-blur-md max-w-3xl mx-auto border-t border-l border-r border-border/50 rounded-tl-lg rounded-tr-lg p-1">
        <div className="bg-background border-t border-l border-r border-border/50 rounded-tl-lg rounded-tr-lg">
          <form onSubmit={isLoading ? handleStop : handleSubmit}>
            <div className="p-4">
              <textarea
                data-slot="textarea"
                className="w-full outline-0 ring-0 resize-none min-h-[44px] max-h-[400px] overflow-y-auto"
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your message here."
                rows={1}
                disabled={isLoading}
              />
            </div>
            <div className="flex items-center justify-between gap-1 px-2">
              <div className="flex items-center gap-1">
                <ModelSelector isLoading={isLoading} />
                <ToolSelector isLoading={isLoading} />
              </div>
              <div>
                <Button
                  type="submit"
                  variant="ghost"
                  className="rounded-full"
                  disabled={isLoading ? false : !input.trim()}
                >
                  <div className="flex items-center gap-2">
                    {isLoading ? (
                      <>
                        <Square className="size-4" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <SendIcon className="size-4" />
                        <span>Send</span>
                      </>
                    )}
                  </div>
                </Button>
              </div>
            </div>
          </form>
          <p className="text-center text-zinc-300 dark:text-zinc-700 text-xs pb-2">
            AI can make mistakes. Please verify the information.
          </p>
        </div>
      </div>
    </div>
  )
}
