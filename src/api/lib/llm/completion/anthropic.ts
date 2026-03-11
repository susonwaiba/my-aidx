import {
  ContentBlockParam,
  MessageStreamParams,
} from '@anthropic-ai/sdk/resources'
import { anthropic } from '@/api/lib/llm/anthropic'
import {
  ChatCompletionChunk,
  ChatCompletionMessageToolCall,
} from 'openai/resources/chat'
import { mapOpenAIToolsToClaude } from '@/api/lib/llm/tools'
import { CreateCompletionProps } from '@/api/lib/llm/completion'

export const createAnthropicCompletion = async (
  props: CreateCompletionProps
) => {
  const messages = props.messages?.map((message) => {
    if (message?.role === 'user') {
      return {
        role: 'user',
        content: [
          {
            type: 'text',
            text: message.content,
          },
        ],
      }
    } else if (message?.role === 'tool') {
      return {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: message?.tool_call_id,
            content: message.content,
          },
        ],
      }
    } else if (message?.role === 'assistant') {
      const messageContent: Array<ContentBlockParam> = []
      const text = message?.content?.toString() || ''
      if (text && text !== '') {
        messageContent.push({
          type: 'text',
          text: text,
        })
      }
      for (const toolCall of message.tool_calls || []) {
        messageContent.push({
          id: toolCall.id,
          type: 'tool_use',
          name: toolCall.function.name,
          input: JSON.parse(toolCall.function.arguments || '{}'),
        })
      }
      return {
        role: 'assistant',
        content: messageContent,
      }
    }
    return message
  })
  const tools = mapOpenAIToolsToClaude(props.tools)
  if (props.debug) {
    console.debug('claude -> system:', props.systemPrompt)
    console.debug('claude -> messages:', JSON.stringify(messages))
    if (tools?.length) {
      console.debug('claude -> tools:', JSON.stringify(tools))
    }
  }
  const finalToolCalls: Array<ChatCompletionChunk.Choice.Delta.ToolCall> = []
  let finalText = ''

  // Check for cancellation periodically
  const checkCancellation = () => {
    if (props.abortSignal?.aborted) {
      throw new Error('AbortError')
    }
  }

  try {
    await anthropic.messages
      .stream({
        model: props.model as any,
        system: props.systemPrompt,
        messages,
        stream: true,
        max_tokens: props.max_tokens || 16000,
        temperature: 0.7,
        tools,
        // betas: [
        //   // "token-efficient-tools-2025-02-19",
        //   "computer-use-2025-01-24",
        // ],
      } as MessageStreamParams)
      .on('text', (text: string) => {
        checkCancellation()
        if (props.debug && Number(props.debug) >= 2) {
          console.debug('claude -> on -> text:', text)
        }
        if (text) {
          finalText += text
          if (props?.onMessage) {
            props?.onMessage({
              message: {
                role: 'assistant',
                content: text,
              },
            })
          }
        }
      })
      .on('message', (message) => {
        checkCancellation()
        if (props.debug) {
          console.debug(
            'claude -> on -> finalMessage:',
            JSON.stringify(message)
          )
        }
        if (message?.content) {
          for (const messageContentIndex in message.content) {
            const messageContent = message.content[messageContentIndex]
            if (messageContent?.type === 'tool_use') {
              const openAiToolCall: ChatCompletionChunk.Choice.Delta.ToolCall =
                {
                  id: messageContent.id,
                  index: Number(messageContentIndex),
                  type: 'function',
                  function: {
                    name: messageContent.name,
                  },
                }
              if (
                messageContent.input &&
                Object.keys(messageContent.input).length > 0
              ) {
                if (!openAiToolCall['function']) {
                  openAiToolCall['function'] = {}
                }
                openAiToolCall['function']['arguments'] = JSON.stringify(
                  messageContent.input
                )
              }
              finalToolCalls.push(openAiToolCall)
            }
          }
          if (finalToolCalls.length > 0 && props.onToolsCall) {
            props.onToolsCall({
              tools: finalToolCalls,
            })
          }
        }
      })
      .done()
  } catch (error) {
    if (error instanceof Error && error.message === 'AbortError') {
      console.debug(
        'Anthropic completion was cancelled, saving partial content'
      )
      // Don't re-throw, we want to save the partial content
    } else {
      throw error
    }
  }

  if (props.onToolsCall && Object.keys(finalToolCalls).length > 0) {
    props.onToolsCall({
      tools: finalToolCalls,
    })
  }

  if (props?.onFinalMessage) {
    await props?.onFinalMessage({
      message: {
        role: 'assistant',
        content: finalText,
        tool_calls: Object.values(
          finalToolCalls
        ) as Array<ChatCompletionMessageToolCall>,
      },
    })
  }
  if (props.debug) {
    console.debug('claude -> finalText:', finalText)
  }
  return finalText
}
