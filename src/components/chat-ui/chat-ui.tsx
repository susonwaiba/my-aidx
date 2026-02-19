import { ChatInput } from '@/components/chat-ui/chat-input'
import { ChatList } from './chat-list'
import { LLM_QUICK_STARTER_PROMPTS } from '@/lib/llmConfig'
import {
  ChatContainerContent,
  ChatContainerRoot,
  ChatContainerScrollAnchor,
} from '@/components/prompt-kit/chat-container'
import { ChatHeader } from '@/components/chat-layout/chat-header'
import { formatChatDate } from '@/lib/formatters'
import { ScrollButton } from '@/components/prompt-kit/scroll-button'
import { setReactInputValue } from '@/lib/vanilla-js-helper'
import { useChatSessionContext } from '@/context/chat-session'

export function ChatUi() {
  const { selectedChat } = useChatSessionContext()
  console.log(' - loaded -> chat-ui -> selectedChat ->', selectedChat)

  const onQuickPromptClick = (text: string) => {
    const wrapper = document.getElementById('app-main-chat-input-wrapper')
    const textarea = wrapper?.querySelector('textarea')
    if (textarea) {
      setReactInputValue(textarea, text)
      textarea.focus()
    }
  }

  return (
    <div className="relative flex h-screen flex-1 flex-col overflow-hidden">
      <ChatContainerRoot className="h-full overflow-y-auto">
        <ChatContainerContent className="px-4 pb-52">
          <ChatHeader />
          {!selectedChat ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center text-muted-foreground max-w-md mx-auto px-4 py-26">
                <div className="text-4xl font-semibold mb-3">
                  Welcome to AI-DX
                </div>
                <div className="leading-relaxed mb-12">
                  Start a conversation by typing a message below.
                </div>
                <div className="flex flex-col gap-2">
                  <div className="font-bold">-: Quick prompts :-</div>
                  {LLM_QUICK_STARTER_PROMPTS.map((val, index) => (
                    <button
                      key={index}
                      className="cursor-pointer text-sm hover:text-black dark:hover:text-white border-0"
                      onClick={() => {
                        onQuickPromptClick(val)
                      }}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="w-full md:w-3xl mx-auto space-y-12">
                {/* Chat creation date header */}
                <div className="flex justify-center pb-4">
                  <div className="inline-flex items-center px-3 py-1 rounded-full bg-muted/50 text-xs text-muted-foreground border border-border/50">
                    <span>
                      {formatChatDate(
                        selectedChat?.createdAt ?? new Date().toDateString()
                      )}
                    </span>
                  </div>
                </div>
                <ChatList />
              </div>
            </>
          )}
          <ChatContainerScrollAnchor />
        </ChatContainerContent>
        <div
          id="app-main-chat-input-wrapper"
          className="absolute w-full md:w-3xl md:left-[50%] md:-translate-x-[50%] px-4 md:px-0 mx-auto bottom-4"
        >
          <ChatInput />
        </div>
        <div className="absolute right-8 bottom-36 lg:bottom-8 z-10">
          <ScrollButton
            className="bg-primary hover:bg-primary/90 shadow-sm"
            variant="default"
            size="icon"
          />
        </div>
      </ChatContainerRoot>
    </div>
  )
}
