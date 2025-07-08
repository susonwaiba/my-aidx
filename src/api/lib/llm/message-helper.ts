import { Message } from '@generated/prisma'
import {
  ChatCompletionUserMessageParam,
  ChatCompletionAssistantMessageParam,
  ChatCompletionToolMessageParam,
  ChatCompletionMessageParam,
} from 'openai/resources/chat'

export const mapMessagesChatCompletion = (
  messages: Message[] | undefined | null
): ChatCompletionMessageParam[] => {
  if (!messages) {
    return []
  }

  return messages
    ?.map((msg) => {
      if (msg?.role === 'user') {
        const message: ChatCompletionUserMessageParam = {
          role: 'user',
          content: msg.content,
        }
        return message
      } else if (msg?.role === 'tool') {
        const message: ChatCompletionToolMessageParam = {
          tool_call_id: 'id',
          role: 'tool',
          content: msg.content,
        }
        if (
          msg.role === 'tool' &&
          msg.rawResponseJson &&
          msg.rawResponseJson !== ''
        ) {
          const rawResponse = JSON.parse(msg.rawResponseJson)
          message['tool_call_id'] = rawResponse?.toolCall?.id
        }
        return message
      } else if (msg?.role === 'assistant') {
        const message: ChatCompletionAssistantMessageParam = {
          role: 'assistant',
          content: msg.content,
        }
        if (
          msg.role === 'assistant' &&
          msg.rawResponseJson &&
          msg.rawResponseJson !== ''
        ) {
          const rawResponse = JSON.parse(msg.rawResponseJson)
          if (rawResponse?.tool_calls && rawResponse?.tool_calls?.length) {
            message['tool_calls'] = rawResponse?.tool_calls
          }
        }
        return message
      }
      return undefined
    })
    ?.filter((item) => item !== undefined)
}
