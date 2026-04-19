import { SimpleToolCall } from '@/components/chat-ui/message/simple-tool-call'

interface ToolCall {
  id: string
  name?: string
  args?: { command?: string; description?: string }
}

interface MessageTool {
  toolCallId: string
  responseJson?: { content?: unknown; status?: string }
}

interface ChatMessageToolCallsProps {
  toolCalls: Array<ToolCall>
  messageTools?: Array<MessageTool>
  isLastMessage: boolean
}

export function ChatMessageToolCalls({
  toolCalls,
  messageTools,
  isLastMessage,
}: ChatMessageToolCallsProps) {
  if (!toolCalls || toolCalls.length === 0) {
    return null
  }

  return (
    <>
      {toolCalls.map((item, tIndex) => {
        const messageTool = messageTools?.find(
          (val) => val.toolCallId === item.id
        )
        const stored = messageTool?.responseJson as
          | { content?: unknown; status?: string }
          | undefined
        const responseContent = stored?.content

        const topLevelStatus = stored?.status
        const hasTopLevelResult =
          topLevelStatus === 'success' || topLevelStatus === 'error'

        const isGenericComplete = hasTopLevelResult

        return (
          <SimpleToolCall
            key={tIndex}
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
      })}
    </>
  )
}
