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

  console.log('Mapping messages for completion:', messages.length, 'messages')
  
  const result: ChatCompletionMessageParam[] = []
  const processedToolMessageIds = new Set<string>()

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i]
    
    if (msg?.role === 'user') {
      const message: ChatCompletionUserMessageParam = {
        role: 'user',
        content: msg.content,
      }
      result.push(message)
    } else if (msg?.role === 'tool') {
      // Skip tool messages here - they will be handled when we process assistant messages with tool calls
      continue
    } else if (msg?.role === 'assistant') {
      // Check if this assistant message has tool calls
      let hasToolCalls = false
      let toolCalls: any[] = []
      
      if (msg.rawResponseJson && msg.rawResponseJson !== '') {
        try {
          const rawResponse = JSON.parse(msg.rawResponseJson)
          if (rawResponse?.tool_calls && Array.isArray(rawResponse.tool_calls) && rawResponse.tool_calls.length > 0) {
            hasToolCalls = true
            toolCalls = rawResponse.tool_calls
            console.log('Found assistant message with tool calls:', toolCalls.length, 'calls')
          }
        } catch (error) {
          console.error('Error parsing assistant message rawResponseJson:', error)
        }
      }
      
      if (hasToolCalls) {
        // For messages with tool calls, create assistant message with tool_calls
        const message: ChatCompletionAssistantMessageParam = {
          role: 'assistant',
          content: msg.content,
          tool_calls: toolCalls,
        }
        result.push(message)
        
        // Now we need to find the corresponding tool results for these tool calls
        // Look ahead in the messages to find tool messages that correspond to these tool calls
        const toolCallIds = toolCalls.map(tc => tc.id)
        const foundToolResults = new Set<string>()
        
        console.log('Looking for tool results for tool call IDs:', toolCallIds)
        
        // Find the next tool messages that correspond to these tool calls
        for (let j = i + 1; j < messages.length; j++) {
          const nextMsg = messages[j]
          if (nextMsg.role === 'tool' && !processedToolMessageIds.has(nextMsg.id.toString())) {
            try {
              if (nextMsg.rawResponseJson && nextMsg.rawResponseJson !== '') {
                const toolResponse = JSON.parse(nextMsg.rawResponseJson)
                if (toolResponse?.toolCall?.id && toolCallIds.includes(toolResponse.toolCall.id)) {
                  // This tool message corresponds to one of our tool calls
                  console.log('Found matching tool result for ID:', toolResponse.toolCall.id)
                  const toolMessage: ChatCompletionToolMessageParam = {
                    role: 'tool',
                    content: nextMsg.content,
                    tool_call_id: toolResponse.toolCall.id,
                  }
                  result.push(toolMessage)
                  processedToolMessageIds.add(nextMsg.id.toString())
                  foundToolResults.add(toolResponse.toolCall.id)
                }
              }
            } catch (error) {
              console.error('Error parsing tool message in pairing:', error)
            }
          } else if (nextMsg.role === 'assistant' || nextMsg.role === 'user') {
            // Stop looking when we hit another assistant or user message
            break
          }
        }
        
        // Check if we have all tool results, if not, create empty tool results for missing ones
        for (const toolCallId of toolCallIds) {
          if (!foundToolResults.has(toolCallId)) {
            console.warn(`Missing tool result for tool call ID: ${toolCallId}`)
            // Create an empty tool result to satisfy the API requirement
            const emptyToolMessage: ChatCompletionToolMessageParam = {
              role: 'tool',
              content: 'Tool call was made but no result was returned.',
              tool_call_id: toolCallId,
            }
            result.push(emptyToolMessage)
          }
        }
      } else {
        // Regular assistant message
        const message: ChatCompletionAssistantMessageParam = {
          role: 'assistant',
          content: msg.content,
        }
        result.push(message)
      }
    }
  }

  console.log('Final mapped messages:', result.length, 'messages')
  return result
}
