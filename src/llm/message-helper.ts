import { Message, MessageTool } from '@generated/prisma'
import {
  AIMessage,
  BaseMessage,
  HumanMessage,
  ToolMessage,
} from '@langchain/core/messages'

export function mapDbMessagesForLlm(
  messages:
    | (Message & {
        MessageTool?: MessageTool[]
      })[]
    | undefined
): BaseMessage[] {
  const list: BaseMessage[] = []
  if (!messages) {
    return list
  }
  for (const message of messages) {
    if (message.role === 'assistant') {
      if (message.responseJson) {
        const json: any = message.responseJson
        if (json.id) {
          list.push(
            new AIMessage({
              ...json,
            })
          )
        }
      }
      if (message.MessageTool) {
        for (const tool of message.MessageTool) {
          if (tool.id && tool.responseJson) {
            list.push(
              new ToolMessage({
                ...(tool.responseJson as any),
              })
            )
          }
        }
      }
    } else if (message.role === 'user') {
      list.push(
        new HumanMessage({
          content: message.content,
        })
      )
    }
  }
  return list
}
