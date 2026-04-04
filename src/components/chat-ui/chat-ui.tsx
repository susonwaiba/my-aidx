import { ChatInput } from '@/components/chat-ui/chat-input'
import { CodeInput } from '@/components/chat-ui/code-input'
import { ChatList } from './chat-list'
import { LLM_QUICK_STARTER_PROMPTS } from '@/lib/llmConfig'
import {
  ChatContainerContent,
  ChatContainerRoot,
  ChatContainerScrollAnchor,
} from '@/components/ui/chat-container'
import { ChatHeader } from '@/components/chat-layout/chat-header'
import { formatChatDate } from '@/lib/formatters'
import { ScrollButton } from '@/components/ui/scroll-button'
import { setReactInputValue } from '@/lib/vanilla-js-helper'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { ProjectType } from '@/lib/project-type'

export function ChatUi() {
  const { isLoading, selectedChat, selectedProject } = useChatSidebarContext()
  const isCodeProject = selectedProject?.type === ProjectType.CODE

  const onQuickPromptClick = (text: string) => {
    const wrapper = document.getElementById('app-main-chat-input-wrapper')
    const textarea = wrapper?.querySelector('textarea')
    if (textarea) {
      setReactInputValue(textarea, text)
      textarea.focus()
    }
  }

  return (
    <div className="relative flex h-[100svh] flex-1 flex-col overflow-hidden">
      <ChatContainerRoot className="h-full overflow-y-auto">
        <ChatContainerContent className="min-h-full">
          <ChatHeader />
          <div
            id="app-main-chat-input-wrapper"
            className="sticky top-[100svh] w-full z-50 h-0"
          >
            <div className="w-full md:w-4xl mx-auto">
              <div className="absolute bottom-0 w-full md:w-4xl">
                <div className="flex justify-center pb-4">
                  <ScrollButton className="shadow-sm h-8 w-8" size="xs" />
                </div>
                <div className="bg-background pb-4 px-2 md:px-10">
                  {isLoading ? null : isCodeProject ? <CodeInput /> : <ChatInput />}
                </div>
              </div>
            </div>
          </div>
          {isLoading ? null : !selectedChat ? (
            <div className="text-muted-foreground w-full md:w-3xl mx-auto px-10 py-12">
              <div>
                <div className="text-6xl font-black mb-3">AI-DX</div>
                <div className="leading-relaxed mb-6">
                  Start a conversation by typing a message below.
                </div>
              </div>
              <div>
                <div className="text-lg font-bold mb-2">Quick prompts:-</div>
                <ul className="list-disc pl-4">
                  {LLM_QUICK_STARTER_PROMPTS.map((val, index) => (
                    <li key={index}>
                      <button
                        type="button"
                        className="cursor-pointer text-left text-sm hover:text-black dark:hover:text-white border-0 mb-2"
                        onClick={() => {
                          onQuickPromptClick(val)
                        }}
                      >
                        {val}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <>
              <div className="w-full md:w-4xl mx-auto px-4">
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
          <div className="pb-52"></div>
          <ChatContainerScrollAnchor />
        </ChatContainerContent>
      </ChatContainerRoot>
    </div>
  )
}
