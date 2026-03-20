import React, { useState } from 'react'
import {
  Message,
  MessageAction,
  MessageActions,
  MessageAvatar,
} from '@/components/ui/message'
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
  PencilIcon,
  RefreshCwIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useChatSessionContext } from '@/context/chat-session'
import { formatDateTime } from '@/lib/formatters'
import { LLM_CONFIGS, LLM_DEFAULT_MODEL } from '@/lib/llmConfig'
import { Loader } from '@/components/ui/loader'
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from '@/components/ui/reasoning'
import { ChatUsageContent } from '@/components/chat-ui/chat-usage-content'
import { useWebSocketContext } from '@/context/web-socket'
import { ChatSimpleInput } from '@/components/chat-ui/chat-simple-input'
import { copyToClipboard } from '@/lib/browser-helper'
import { toast } from 'sonner'

export interface ChatListProps {
  loaderComponent?: React.ReactNode | React.ReactNode
}

export function ChatList(props: ChatListProps) {
  const [messageEditIds, setMessageEditIds] = useState<string[]>([])
  const { regenerateMessage, likeMessage, forkChat } = useWebSocketContext()
  const { isLoading, chatMessages, isGenerating, chatSessionConfig } =
    useChatSessionContext()

  const handleCopy = async (text: string) => {
    try {
      const isCopied = await copyToClipboard(text)
      if (isCopied) {
        toast.success('Text copied to clipboard')
      }
    } catch (err: any) {}
  }

  return (
    <>
      {isLoading ? props.loaderComponent : null}
      {chatMessages?.items.map((message, index) => {
        const isLastMessage = index + 1 === chatMessages?.rowCount
        return (
          <Message
            key={`msg-${message.id}-${index}`}
            className={`mb-4 group ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {messageEditIds.includes(message.id) ? (
              <div className="w-full">
                {message.role === 'assistant' ? (
                  <div className="flex items-center gap-2 mb-2">
                    <div>
                      <MessageAvatar src="#" alt="AI Assistant" fallback="AI" />
                    </div>
                    <div className="text-md font-semibold">
                      {message.model && LLM_CONFIGS[message.model]
                        ? LLM_CONFIGS[message.model].name
                        : message.model}
                    </div>
                    <div className="text-xs text-muted-foreground md:hidden group-hover:inline text-right pt-1">
                      {formatDateTime(message.createdAt)}
                    </div>
                  </div>
                ) : null}
                <ChatSimpleInput
                  defaultValue={
                    message.role === 'assistant'
                      ? ((message?.responseJson as any)?.content ??
                        message.content)
                      : message.content
                  }
                  onCancel={() => {
                    setMessageEditIds((prev) => {
                      const newIds = [...prev]
                      return newIds.filter((id) => id !== message.id)
                    })
                  }}
                />
              </div>
            ) : message.role === 'tool' ? (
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
                    <div className="w-full md:px-10">
                      <Tool
                        className="w-full max-w-md mb-4"
                        toolPart={{
                          type: rawResponseJson?.toolCall?.function?.name ?? '',
                          state: 'output-available',
                          input: toolArguments,
                        }}
                      />
                      <CodeBlock>
                        <CodeBlockGroup className="border-border border-b px-2">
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
                  <div className="w-full md:px-10">
                    <Tool
                      toolPart={{
                        type: rawResponseJson?.toolCall?.function?.name ?? '',
                        state: 'output-available',
                        input: toolArguments,
                        output: {
                          result: message.content,
                        },
                      }}
                    />
                  </div>
                )
              })()
            ) : (
              <div
                className={message.role === 'user' ? 'max-w-full' : 'w-full'}
              >
                {message.role === 'assistant' ? (
                  <div className="flex items-center gap-2">
                    <div>
                      <MessageAvatar src="#" alt="AI Assistant" fallback="AI" />
                    </div>
                    <div className="text-md font-semibold">
                      {message.model && LLM_CONFIGS[message.model]
                        ? LLM_CONFIGS[message.model].name
                        : message.model}
                    </div>
                    <div className="text-xs text-muted-foreground md:hidden group-hover:inline text-right pt-1">
                      {formatDateTime(message.createdAt)}
                    </div>
                  </div>
                ) : (
                  <div className="min-h-6 text-right md:px-10">
                    <div className="text-xs text-muted-foreground md:hidden group-hover:inline">
                      {formatDateTime(message.createdAt)}
                    </div>
                  </div>
                )}
                {message.role === 'assistant' &&
                (message.responseJson as any)?.additional_kwargs
                  ?.reasoning_content ? (
                  <Reasoning
                    isStreaming={isLastMessage && isGenerating}
                    className="md:px-10 pt-2 md:pt-0"
                  >
                    <ReasoningTrigger className="text-sm">
                      <span className="text-muted-foreground">
                        Show reasoning
                      </span>
                    </ReasoningTrigger>
                    <ReasoningContent className="border-l-2 border-l-slate-200 px-2 dark:border-l-slate-700 whitespace-pre-line">
                      {(message.responseJson as any)?.additional_kwargs
                        ?.reasoning_content ?? ''}
                    </ReasoningContent>
                  </Reasoning>
                ) : null}
                <div
                  className={`flex flex-col ${message.role === 'user' ? 'items-end' : ''} md:px-10`}
                >
                  <div
                    className={`prose prose-sm md:prose-base dark:prose-invert max-w-full ${message.role === 'user' ? 'whitespace-pre-line inline bg-muted px-3 py-1 rounded-lg' : ''}`}
                  >
                    {message.role === 'assistant' ? (
                      <Markdown>
                        {(message?.responseJson as any)?.content ?? ''}
                      </Markdown>
                    ) : (
                      message.content
                    )}
                  </div>
                  {(message?.responseJson as any)?.tool_calls?.map(
                    (item: any, tIndex: number) => {
                      const messageTool = message?.MessageTool?.find(
                        (val) => val.toolCallId === item.id
                      )
                      return (
                        <Tool
                          key={tIndex}
                          defaultOpen={isLastMessage}
                          className="w-full max-w-md mb-4"
                          toolPart={{
                            type: item?.name ?? '',
                            state: (messageTool?.responseJson as any)?.content
                              ? (messageTool?.responseJson as any)?.status ===
                                'success'
                                ? 'output-available'
                                : 'output-error'
                              : 'input-streaming',
                            input: item?.args ?? {},
                            toolCallId: item.id,
                            output: (messageTool?.responseJson as any)?.content,
                          }}
                        />
                      )
                    }
                  )}

                  {(message.role === 'assistant' || message.role === 'tool') &&
                  isLastMessage &&
                  isGenerating ? (
                    <div className="flex items-center gap-4 py-2">
                      <Loader variant="pulse-dot" />
                      <Loader variant="loading-dots" text="Generating" />
                    </div>
                  ) : null}
                  {(isLastMessage && !isGenerating) || !isLastMessage ? (
                    <MessageActions
                      className={cn(
                        '-ml-2.5 flex gap-0 md:opacity-0 transition-opacity duration-150 group-hover:opacity-100',
                        isLastMessage && 'opacity-100 md:opacity-100',
                        message.role === 'user' && 'py-2'
                      )}
                    >
                      <MessageAction tooltip="Edit" delayDuration={100}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="rounded-full"
                          onClick={() => {
                            if (!messageEditIds.includes(message.id)) {
                              setMessageEditIds((prev) => {
                                const newIds = [...prev]
                                newIds.push(message.id)
                                return newIds
                              })
                            }
                          }}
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
                      {(message?.responseJson as any)?.usage_metadata ? (
                        <ChatUsageContent
                          usage_metadata={
                            (message?.responseJson as any)?.usage_metadata
                          }
                          response_metadata={
                            (message?.responseJson as any)?.response_metadata
                          }
                          content_length={
                            (message?.responseJson as any)?.content?.length ?? 0
                          }
                        />
                      ) : null}
                      {message.role === 'assistant' ? (
                        <>
                          <MessageAction tooltip="Like" delayDuration={100}>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="rounded-full"
                              onClick={() => {
                                if (message.like > 0) {
                                  likeMessage({
                                    chatId: message.chatId,
                                    messageId: message.id,
                                    value: 0,
                                  })
                                } else {
                                  likeMessage({
                                    chatId: message.chatId,
                                    messageId: message.id,
                                    value: 1,
                                  })
                                }
                              }}
                            >
                              <ThumbsUpIcon
                                className={
                                  message.like > 0 ? 'fill-primary' : ''
                                }
                              />
                            </Button>
                          </MessageAction>
                          <MessageAction tooltip="Dislike" delayDuration={100}>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="rounded-full"
                              onClick={() => {
                                if (message.like < 0) {
                                  likeMessage({
                                    chatId: message.chatId,
                                    messageId: message.id,
                                    value: 0,
                                  })
                                } else {
                                  likeMessage({
                                    chatId: message.chatId,
                                    messageId: message.id,
                                    value: -1,
                                  })
                                }
                              }}
                            >
                              <ThumbsDownIcon
                                className={
                                  message.like < 0 ? 'fill-red-500/50' : ''
                                }
                              />
                            </Button>
                          </MessageAction>
                          <MessageAction
                            tooltip="Fork to new chat"
                            delayDuration={100}
                          >
                            <Button
                              variant="ghost"
                              size="icon"
                              className="rounded-full"
                              onClick={() => {
                                forkChat({
                                  chatId: message.chatId,
                                  messageId: message.id,
                                })
                              }}
                            >
                              <GitForkIcon className="rotate-180" />
                            </Button>
                          </MessageAction>
                          <MessageAction
                            tooltip="Regenerate"
                            delayDuration={100}
                          >
                            <Button
                              variant="ghost"
                              size="icon"
                              className="rounded-full"
                              onClick={() => {
                                regenerateMessage({
                                  chatId: message.chatId,
                                  messageId: message.id,
                                  model:
                                    chatSessionConfig.selectedModel ||
                                    LLM_DEFAULT_MODEL,
                                  config: chatSessionConfig,
                                })
                              }}
                            >
                              <RefreshCwIcon />
                            </Button>
                          </MessageAction>
                        </>
                      ) : null}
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
