import { Message, MessageAvatar } from '@/components/prompt-kit/message'
import { Markdown } from '@/components/prompt-kit/markdown'
import { Loader } from '@/components/prompt-kit/loader'
import { ChatMessageToolCalls } from './chat-message-tool-calls'
import { Reasoning } from '@/components/chat-ui/message/reasoning'
import { safeMarkdownString } from '@/lib/chat-helper'
import { formatDateTime } from '@/lib/formatters'
import { MessageActionsBar } from './message-actions'
import { MessageEditForm } from './message-edit-form'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { useAppContext } from '@/context/app'
import { ProjectType } from '@/lib/project-type'
import { CODE_HARNESS_OPTIONS } from '@/components/chat-ui/code-harness-options'
import { CodeHarnessIcon } from '@/components/chat-ui/code-harness-icon'
import { CodeHarness } from '@/context/app'
import { cn } from '@/lib/utils'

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
  isEditing: boolean
  onEdit: () => void
  onCancelEdit: () => void
  hideAiHeader?: boolean
  hideAiFooter?: boolean
}

export function ChatMessage({
  message,
  isLastMessage,
  isGenerating,
  isEditing,
  onEdit,
  onCancelEdit,
  hideAiHeader,
  hideAiFooter,
}: ChatMessageProps) {
  const { selectedChat, selectedProject } = useChatSidebarContext()
  const { availableModels } = useAppContext()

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
          {(() => {
            const modelById = availableModels.find(
              (m) => m.id === message.model
            )
            const modelByCode = availableModels.find(
              (m) => m.code === message.model
            )
            return modelById?.label || modelByCode?.label || message.model
          })()}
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
      className={cn(
        'group',
        message.role === 'user' ? 'justify-end' : 'justify-start',
        hideAiFooter ? '' : 'mb-4'
      )}
    >
      <div className={message.role === 'user' ? 'max-w-full' : 'w-full'}>
        {hideAiHeader ? null : message.role === 'assistant' ? (
          renderAssistantProfile()
        ) : (
          <div className="min-h-6 text-right md:px-10">
            <div className="text-xs text-muted-foreground md:hidden group-hover:inline">
              {formatDateTime(message.createdAt)}
            </div>
          </div>
        )}
        <div
          className={`flex flex-col ${message.role === 'user' ? 'items-end' : ''} md:px-10`}
        >
          {message.role === 'assistant' &&
          (message.responseJson as any)?.additional_kwargs
            ?.reasoning_content ? (
            <Reasoning
              content={
                (message.responseJson as any)?.additional_kwargs
                  ?.reasoning_content
              }
            />
          ) : null}
          <div
            className={`${message.role === 'user' ? 'whitespace-pre-line inline bg-muted px-3 py-1 rounded-lg' : ''}`}
          >
            {message.role === 'assistant' ? (
              <Markdown className="chat-message prose dark:prose-invert max-w-full">
                {safeMarkdownString(
                  (message?.responseJson as { content?: unknown } | undefined)
                    ?.content
                )}
              </Markdown>
            ) : (
              message.content
            )}
          </div>
          <ChatMessageToolCalls
            toolCalls={(message?.responseJson as any)?.tool_calls ?? []}
            messageTools={message?.MessageTool}
            isLastMessage={isLastMessage}
            bashToolName={
              selectedProject?.type === ProjectType.CODE ? undefined : 'Bash'
            }
          />
          {(message.role === 'assistant' || message.role === 'tool') &&
          isLastMessage &&
          isGenerating ? (
            <div className="flex items-center gap-4 py-2">
              <Loader variant="pulse-dot" />
              <Loader variant="loading-dots" text="Generating" />
            </div>
          ) : null}
          {!hideAiFooter ? (
            <MessageActionsBar
              messageId={message.id}
              chatId={message.chatId}
              content={message.content}
              role={message.role}
              like={message.like}
              isLastMessage={isLastMessage}
              isGenerating={isGenerating}
              usage_metadata={(message.responseJson as any)?.usage_metadata}
              response_metadata={
                (message.responseJson as any)?.response_metadata
              }
              content_length={(message.responseJson as any)?.content?.length}
              onEdit={onEdit}
              canBeForked={harnessKey ? isLastMessage : true}
              canRegenerate={harnessKey ? isLastMessage : true}
            />
          ) : null}
        </div>
      </div>
    </Message>
  )
}
