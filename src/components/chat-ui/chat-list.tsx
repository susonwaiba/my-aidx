import { useState } from 'react'
import {
  Message,
  MessageAction,
  MessageActions,
  MessageAvatar,
} from '@/components/prompt-kit/message'
import { Markdown } from '@/components/prompt-kit/markdown'
import { Tool } from '@/components/prompt-kit/tool'
import {
  CodeBlock,
  CodeBlockCode,
  CodeBlockGroup,
} from '@/components/prompt-kit/code-block'
import { Button } from '@/components/ui/button'
import {
  CheckIcon,
  CopyIcon,
  GitForkIcon,
  InfoIcon,
  PencilIcon,
  RefreshCwIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useChatSessionContext } from '@/context/chat-session'
import { formatDateTime } from '@/lib/formatters'
import { LLM_CONFIGS } from '@/lib/llmConfig'

export function ChatList() {
  const { chatMessages, isGenerating } = useChatSessionContext()
  const [copied, setCopied] = useState(false)

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      {chatMessages?.items
        ?.filter(
          (message) =>
            message && message.content !== undefined && message.content !== null
        )
        .map((message, index) => {
          const isLastMessage = index + 1 === chatMessages?.rowCount
          return (
            <Message
              key={`msg-${message.id}-${index}`}
              className={`group ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {message.role === 'tool' ? (
                (() => {
                  const rawResponseJson = JSON.parse(
                    message?.rawResponseJson ?? '{}'
                  )
                  const toolArguments = JSON.parse(
                    rawResponseJson?.toolCall?.function?.arguments ?? '{}'
                  )
                  if (
                    ['terminal', 'bash', 'restart_dev_server'].includes(
                      rawResponseJson?.toolCall?.function?.name
                    )
                  ) {
                    return (
                      <div className="w-full">
                        <Tool
                          className="w-full max-w-md mb-4"
                          toolPart={{
                            type:
                              rawResponseJson?.toolCall?.function?.name ?? '',
                            state: 'output-available',
                            input: toolArguments,
                          }}
                        />
                        <CodeBlock>
                          <CodeBlockGroup className="border-border border-b px-4 py-2">
                            <div className="flex items-center gap-2">
                              <div className="bg-primary/10 text-primary rounded px-2 py-1 text-xs font-medium">
                                Console
                              </div>
                              <span className="text-muted-foreground text-sm">
                                Output
                              </span>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                handleCopy(message.content)
                              }}
                            >
                              {copied ? (
                                <CheckIcon className="h-4 w-4 text-green-500" />
                              ) : (
                                <CopyIcon className="h-4 w-4" />
                              )}
                            </Button>
                          </CodeBlockGroup>
                          <CodeBlockCode
                            code={message.content}
                            language="console"
                            className="dark:[&_pre]:!bg-background"
                          />
                        </CodeBlock>
                      </div>
                    )
                  }
                  return (
                    <Tool
                      className="w-full max-w-md"
                      toolPart={{
                        type: rawResponseJson?.toolCall?.function?.name ?? '',
                        state: 'output-available',
                        input: toolArguments,
                        output: {
                          result: message.content,
                        },
                      }}
                    />
                  )
                })()
              ) : (
                <div className="max-w-full">
                  {message.role === 'assistant' ? (
                    <div className="flex items-center gap-2">
                      <div>
                        <MessageAvatar
                          src="#"
                          alt="AI Assistant"
                          fallback="AI"
                        />
                      </div>
                      <div className="text-lg font-semibold">
                        {message.model && LLM_CONFIGS[message.model]
                          ? LLM_CONFIGS[message.model].name
                          : message.model}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDateTime(message.createdAt)}
                      </div>
                    </div>
                  ) : null}
                  <div
                    className={`flex flex-col ${message.role === 'user' ? 'items-end' : ''} md:px-10`}
                  >
                    <div
                      className={`prose dark:prose-invert min-h-4 max-w-full ${message.role === 'user' ? 'inline bg-muted px-3 py-1 rounded-lg mb-4' : ''}`}
                    >
                      {message.role === 'assistant' ? (
                        <Markdown>{message.content}</Markdown>
                      ) : (
                        message.content
                      )}
                    </div>
                    {(isLastMessage && !isGenerating) || !isLastMessage ? (
                      <MessageActions
                        className={cn(
                          '-ml-2.5 flex gap-0 md:opacity-0 transition-opacity duration-150 group-hover:opacity-100',
                          isLastMessage && 'opacity-100 md:opacity-100'
                        )}
                      >
                        <MessageAction tooltip="Edit" delayDuration={100}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full"
                          >
                            <PencilIcon />
                          </Button>
                        </MessageAction>
                        <MessageAction tooltip="Copy" delayDuration={100}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full"
                            onClick={() => {
                              handleCopy(message.content)
                            }}
                          >
                            <CopyIcon />
                          </Button>
                        </MessageAction>
                        <MessageAction
                          tooltip={
                            <div>
                              <div>Token used: {message?.tokenUsage}</div>
                              <div>
                                Character length: {message.content?.length}
                              </div>
                            </div>
                          }
                          delayDuration={100}
                        >
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full"
                          >
                            <InfoIcon />
                          </Button>
                        </MessageAction>
                        {message.role === 'assistant' ? (
                          <>
                            <MessageAction tooltip="Upvote" delayDuration={100}>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="rounded-full"
                              >
                                <ThumbsUpIcon />
                              </Button>
                            </MessageAction>
                            <MessageAction
                              tooltip="Downvote"
                              delayDuration={100}
                            >
                              <Button
                                variant="ghost"
                                size="icon"
                                className="rounded-full"
                              >
                                <ThumbsDownIcon />
                              </Button>
                            </MessageAction>
                          </>
                        ) : null}
                        <MessageAction
                          tooltip="Fork to new chat"
                          delayDuration={100}
                        >
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full"
                          >
                            <GitForkIcon className="rotate-180" />
                          </Button>
                        </MessageAction>
                        <MessageAction
                          tooltip="Regenerate from here"
                          delayDuration={100}
                        >
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full"
                          >
                            <RefreshCwIcon />
                          </Button>
                        </MessageAction>
                      </MessageActions>
                    ) : null}
                  </div>
                </div>
              )}
            </Message>
          )
        })}
    </>
  )
}
