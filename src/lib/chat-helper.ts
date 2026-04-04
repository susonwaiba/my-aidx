import { Message, MessageTool } from '@generated/prisma'

function asMergeString(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }
  if (typeof value === 'string') {
    return value
  }
  return String(value)
}

/** Use before passing into external Markdown/marked (avoids "undefined" and bad .replace). */
export function safeMarkdownString(value: unknown): string {
  return asMergeString(value)
}

export const mergeMessageResponseJson = (r1: any, r2: any): any => {
  const r1Content = asMergeString(r1?.content)
  const r2Content = asMergeString(r2?.content)
  const r1ak = r1?.additional_kwargs ?? {}
  const r2ak = r2?.additional_kwargs ?? {}
  const r1Reason = asMergeString(r1ak.reasoning_content)
  const r2Reason = asMergeString(r2ak.reasoning_content)
  const mergedReasoning = r2Reason.length > 0 ? r1Reason + r2Reason : r1Reason

  const r3 = r1
    ? {
        ...r1,
        name: r2?.name ? r2.name : r1.name,
        content: r1Content + r2Content,
        additional_kwargs: {
          ...r1ak,
          ...r2ak,
          reasoning_content: mergedReasoning,
        },
        response_metadata: r2.response_metadata
          ? r2.response_metadata
          : r1?.response_metadata,
        tool_calls: r2?.tool_calls?.length ? r2.tool_calls : r1.tool_calls,
        tool_call_chunks: r2?.tool_call_chunks?.length
          ? r2.tool_call_chunks
          : r1.tool_call_chunks,
        invalid_tool_calls: r2?.invalid_tool_calls?.length
          ? r2.invalid_tool_calls
          : r1.invalid_tool_calls,
        usage_metadata: r2?.usage_metadata
          ? r2.usage_metadata
          : r1.usage_metadata,
      }
    : r2
  return r3
}

export const mergeMessageWithData = (
  message: Message & {
    MessageTool?: MessageTool[]
  },
  data: any
) => {
  if (typeof data?.model === 'string' && data.model.trim().length > 0) {
    message.model = data.model.trim()
  }
  if (data?.reasoning) {
    if (!message.reasoning) {
      message.reasoning = data?.reasoning
    } else {
      message.reasoning = message.reasoning + data?.reasoning
    }
  }
  if (data?.content) {
    const prev = message.content ?? ''
    message.content = prev + data.content
  }
  if (data?.responseJson) {
    message.responseJson = message.responseJson
      ? mergeMessageResponseJson(message?.responseJson, data?.responseJson)
      : data?.responseJson
  }
  if (data?.MessageTool && data?.MessageTool?.length) {
    if (message['MessageTool']) {
      for (const messageTool of data.MessageTool) {
        const alreadyExists = message['MessageTool']?.find(
          (val) => val.id === messageTool.id
        )
        if (!alreadyExists) {
          message['MessageTool'].push(messageTool)
        }
      }
    } else {
      message['MessageTool'] = data?.MessageTool
    }
  }
  return message
}

export const replaceMessageWithData = (
  message: Message & {
    MessageTool?: MessageTool[]
  },
  data: any
) => {
  if (typeof data?.model === 'string' && data.model.trim().length > 0) {
    message.model = data.model.trim()
  }
  if (data?.reasoning) {
    message.reasoning = data?.reasoning
  }
  if (data?.content) {
    message.content = data.content
  }
  if (data?.responseJson) {
    message.responseJson = data?.responseJson
  }
  if (data?.MessageTool && data.MessageTool.length > 0) {
    const incoming = data.MessageTool as MessageTool[]
    const existing = message.MessageTool ?? []
    const next = [...existing]
    for (const tool of incoming) {
      if (tool.id) {
        const idx = next.findIndex((t) => t.id === tool.id)
        if (idx >= 0) {
          next[idx] = tool
        } else {
          next.push(tool)
        }
      } else {
        next.push(tool)
      }
    }
    message.MessageTool = next
  }
  return message
}
