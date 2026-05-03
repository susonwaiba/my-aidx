import { ChatInput } from '@/components/chat-ui/chat-input'
import { CodeInput } from '@/components/chat-ui/code-input'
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
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { ProjectType } from '@/lib/project-type'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Link } from '@tanstack/react-router'
import { WrenchIcon, XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useEffect } from 'react'

export function ChatUi() {
  const { isLoading, selectedChat, selectedProject } = useChatSidebarContext()
  const isCodeProject = selectedProject?.type === ProjectType.CODE

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Shift + Esc
      if (e.shiftKey && e.key === 'Escape') {
        e.preventDefault()

        const wrapper = document.getElementById('app-main-chat-input-wrapper')
        const textarea = wrapper?.querySelector('textarea')
        if (textarea) {
          textarea.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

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
      <ChatContainerRoot
        className="h-full overflow-y-auto"
        {...{
          resize: 'smooth',
          initial: 'smooth',
        }}
      >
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
                  {isLoading ? null : isCodeProject ? (
                    <CodeInput />
                  ) : (
                    <ChatInput />
                  )}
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
              {selectedProject ? (
                <Card className="mb-6">
                  <CardContent className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <div className="text-lg font-bold">
                        {selectedProject.name}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          title="Edit project"
                          asChild
                        >
                          <Link to={`/p/${selectedProject.id}/edit`}>
                            <WrenchIcon className="size-3.5" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          title="Deselect project"
                          asChild
                        >
                          <Link to={`/`}>
                            <XIcon className="size-4" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                    <div className="text-sm">
                      Type:{' '}
                      <Badge variant="outline">{selectedProject.type}</Badge>
                    </div>
                    {selectedProject.projectPath ? (
                      <div className="text-sm">
                        Path:{' '}
                        <Badge variant="outline">
                          {selectedProject.projectPath}
                        </Badge>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}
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
