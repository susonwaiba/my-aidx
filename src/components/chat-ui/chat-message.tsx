import { Message, MessageAvatar } from '@/components/ui/message'
import { Markdown } from '@/components/prompt-kit/markdown'
import { Tool } from '@/components/prompt-kit/tool'
import { TerminalTool } from './terminal-tool'
import { Loader } from '@/components/ui/loader'
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from '@/components/ui/reasoning'
import { safeMarkdownString } from '@/lib/chat-helper'
import { LLM_CONFIGS } from '@/lib/llmConfig'
import { formatDateTime } from '@/lib/formatters'
import { MessageActionsBar } from './message-actions'
import { MessageEditForm } from './message-edit-form'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { ProjectType } from '@/lib/project-type'
import { CODE_HARNESS_OPTIONS } from '@/components/chat-ui/code-harness-options'
import { CodeHarnessIcon } from '@/components/chat-ui/code-harness-icon'
import { CodeHarness } from '@/context/chat-session'

interface ChatMessageProps {
  message: {
    id: string
    chatId: string
    role: string
    content: string
    model?: string
    like: number
    createdAt: Date
    responseJson?: any
    MessageTool?: Array<{
      toolCallId: string
      responseJson?: any
    }>
  }
  isLastMessage: boolean
  isGenerating: boolean
  hideAssistantProfile?: boolean
  isEditing: boolean
  onEdit: () => void
  onCancelEdit: () => void
}

export function ChatMessage({
  message,
  isLastMessage,
  isGenerating,
  hideAssistantProfile,
  isEditing,
  onEdit,
  onCancelEdit,
}: ChatMessageProps) {
  const { selectedChat, selectedProject } = useChatSidebarContext()

  const harnessKey =
    selectedProject?.type === ProjectType.CODE
      ? selectedChat?.codeHarness
      : undefined
  const harnessOption =
    harnessKey != undefined && harnessKey != null && harnessKey !== ''
      ? CODE_HARNESS_OPTIONS[harnessKey as CodeHarness]
      : undefined
  const harnessDisplayName = harnessOption?.name

  const renderAssistantProfile = () => {
    if (hideAssistantProfile) {
      return null
    }

    return (
      <div className="flex items-center gap-2">
        <div>
          {selectedProject?.type === ProjectType.CODE && harnessOption ? (
            <CodeHarnessIcon
              harnessId={harnessOption.id}
              className="h-8 w-8 object-contain"
            />
          ) : (
            <MessageAvatar src="#" alt="AI Assistant" fallback="AI" />
          )}
        </div>
        <div className="text-md font-semibold">
          {selectedProject?.type === ProjectType.CODE && harnessDisplayName
            ? `${harnessDisplayName} ${message.model && message.model !== '' ? ' - ' : ''}`
            : null}
          {message.model && LLM_CONFIGS[message.model]?.name
            ? LLM_CONFIGS[message.model].name
            : message.model}
        </div>
        <div className="text-xs text-muted-foreground md:hidden group-hover:inline text-right pt-1">
          {formatDateTime(message.createdAt)}
        </div>
      </div>
    )
  }

  if (isEditing) {
    return (
      <Message
        key={`msg-${message.id}`}
        className={`mb-4 group ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
      >
        <MessageEditForm
          assistantProfile={
            message.role === 'assistant' ? renderAssistantProfile() : undefined
          }
          message={message}
          onCancel={onCancelEdit}
        />
      </Message>
    )
  }

  return (
    <Message
      key={`msg-${message.id}`}
      className={`mb-4 group ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
    >
      <div className={message.role === 'user' ? 'max-w-full' : 'w-full'}>
        {message.role === 'assistant' ? (
          renderAssistantProfile()
        ) : (
          <div className="min-h-6 text-right md:px-10">
            <div className="text-xs text-muted-foreground md:hidden group-hover:inline">
              {formatDateTime(message.createdAt)}
            </div>
          </div>
        )}
        {message.role === 'assistant' &&
        (message.responseJson as any)?.additional_kwargs?.reasoning_content ? (
          <Reasoning
            isStreaming={true}
            // isStreaming={isLastMessage && isGenerating}
            className="md:px-10 pt-2 md:pt-0"
          >
            <ReasoningTrigger className="text-sm">
              <span className="text-muted-foreground">Show reasoning</span>
            </ReasoningTrigger>
            <ReasoningContent className="border-l-2 border-l-slate-200 px-2 dark:border-l-slate-700 whitespace-pre-line">
              {safeMarkdownString(
                (
                  message.responseJson as {
                    additional_kwargs?: { reasoning_content?: unknown }
                  }
                )?.additional_kwargs?.reasoning_content
              )}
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
                {safeMarkdownString(
                  (message?.responseJson as { content?: unknown } | undefined)
                    ?.content
                )}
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
              const stored = messageTool?.responseJson as
                | { content?: unknown; status?: string }
                | undefined
              const responseContent = stored?.content
              const isTerminal =
                item?.name === 'Bash' || item?.name === 'execute_terminal'

              /** DB row uses { content, status }; empty content is valid (e.g. Gemini tool_result output: ""). */
              const topLevelStatus = stored?.status
              const hasTopLevelResult =
                topLevelStatus === 'success' || topLevelStatus === 'error'

              if (isTerminal) {
                let stdout: string | undefined
                let stderr: string | undefined
                let exitCode: number | undefined
                let embeddedStatus: string | undefined

                if (typeof responseContent === 'string') {
                  try {
                    const parsed = JSON.parse(responseContent)
                    stdout = parsed.stdout
                    stderr = parsed.stderr
                    exitCode = parsed.exitCode
                    embeddedStatus = parsed.status
                  } catch {
                    stdout = responseContent
                  }
                } else if (
                  responseContent &&
                  typeof responseContent === 'object'
                ) {
                  stdout = (responseContent as any).stdout
                  stderr = (responseContent as any).stderr
                  exitCode = (responseContent as any).exitCode
                  embeddedStatus = (responseContent as any).status
                }

                const resolvedStatus = hasTopLevelResult
                  ? topLevelStatus
                  : embeddedStatus
                const isComplete =
                  resolvedStatus === 'success' || resolvedStatus === 'error'

                let displayExitCode = exitCode
                if (
                  displayExitCode === undefined &&
                  resolvedStatus === 'success'
                ) {
                  displayExitCode = 0
                }
                if (
                  displayExitCode === undefined &&
                  resolvedStatus === 'error'
                ) {
                  displayExitCode = 1
                }

                return (
                  <TerminalTool
                    key={tIndex}
                    defaultOpen={true}
                    // defaultOpen={isLastMessage}
                    className="w-full max-w-md mb-4"
                    toolName={item?.name}
                    toolCallId={item.id}
                    command={item?.args?.command ?? ''}
                    state={
                      isComplete
                        ? resolvedStatus === 'success'
                          ? 'output-available'
                          : 'output-error'
                        : 'input-streaming'
                    }
                    stdout={stdout}
                    stderr={stderr}
                    exitCode={displayExitCode}
                  />
                )
              }

              const isGenericComplete = hasTopLevelResult

              return (
                <Tool
                  key={tIndex}
                  defaultOpen={true}
                  // defaultOpen={isLastMessage}
                  className="w-full max-w-md mb-4"
                  toolPart={{
                    type: item?.name ?? '',
                    state: isGenericComplete
                      ? topLevelStatus === 'success'
                        ? 'output-available'
                        : 'output-error'
                      : 'input-streaming',
                    input: item?.args ?? {},
                    toolCallId: item.id,
                    output: responseContent as any,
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
          <MessageActionsBar
            messageId={message.id}
            chatId={message.chatId}
            content={message.content}
            role={message.role}
            like={message.like}
            isLastMessage={isLastMessage}
            isGenerating={isGenerating}
            usage_metadata={(message.responseJson as any)?.usage_metadata}
            response_metadata={(message.responseJson as any)?.response_metadata}
            content_length={(message.responseJson as any)?.content?.length}
            onEdit={onEdit}
            canBeForked={harnessKey ? isLastMessage : true}
            canRegenerate={harnessKey ? isLastMessage : true}
          />
        </div>
      </div>
    </Message>
  )
}
