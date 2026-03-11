import { openai } from '@/api/lib/llm/openai'
import {
  ChatCompletionSystemMessageParam,
  ChatCompletionMessageParam,
  ChatCompletionChunk,
  ChatCompletionMessageToolCall,
  ChatCompletionDeveloperMessageParam,
} from 'openai/resources/chat'
import { CreateCompletionProps } from '@/api/lib/llm/completion'
import { LLM_CONFIGS } from '@/lib/llmConfig'

const NEWER_MODEL_INITIALS: string[] = []

export const createOpenAiCompletion = async (props: CreateCompletionProps) => {
  const messages: Array<ChatCompletionMessageParam> = [
    ...(props.messages || []),
  ]
  if (props.systemPrompt) {
    let systemRole = 'system'
    for (const newerModel of NEWER_MODEL_INITIALS) {
      if (props.model?.startsWith(newerModel)) {
        systemRole = 'developer'
      }
    }
    if (systemRole === 'developer') {
      messages.unshift({
        role: systemRole,
        content: props.systemPrompt,
      } as ChatCompletionDeveloperMessageParam)
    } else if (systemRole === 'system') {
      messages.unshift({
        role: systemRole,
        content: props.systemPrompt,
      } as ChatCompletionSystemMessageParam)
    }
  }
  if (props.debug) {
    console.debug('messages:', JSON.stringify(messages))
    console.debug('---------------------------------------------------------')
    if (props.tools?.length) {
      console.debug('tools:', JSON.stringify(props.tools))
      console.debug('---------------------------------------------------------')
    }
  }

  const completion = await openai.chat.completions.create({
    model: props.model,
    messages,
    stream: true,
    // max_tokens: props.max_tokens || 8000,
    max_completion_tokens: props.max_tokens || 8000,
    temperature: 0.7,
    // reasoning_effort: LLM_CONFIGS[props.model]?.features?.thinking
    //   ? 'low'
    //   : undefined,
    tools: LLM_CONFIGS[props.model]?.features?.tools ? props.tools : undefined,
    ...{
      think: LLM_CONFIGS[props.model]?.features?.thinking ? true : undefined,
    },
  })

  const finalMessage: ChatCompletionMessageParam & {
    reasoning?: string
  } = {
    role: 'assistant',
    content: '',
    reasoning: '',
  }
  const finalToolCalls: Record<
    number,
    ChatCompletionChunk.Choice.Delta.ToolCall
  > = {}

  try {
    for await (const part of completion) {
      if (props.debug && Number(props.debug) >= 2) {
        console.debug('completion -> part:', JSON.stringify(part))
      }
      const text = part.choices[0]?.delta?.content || ''
      if (text && text !== '') {
        finalMessage.content += text
        if (props?.onMessage) {
          props?.onMessage({
            message: {
              role: 'assistant',
              content: text,
            },
          })
        }
      }
      const reasoning = (part.choices[0]?.delta as any)?.reasoning || ''
      if (reasoning && reasoning !== '') {
        finalMessage.reasoning += reasoning
        if (props?.onMessage) {
          props?.onMessage({
            message: {
              role: 'assistant',
              reasoning: reasoning,
            },
          })
        }
      }
      const toolCalls: Array<ChatCompletionChunk.Choice.Delta.ToolCall> =
        part.choices[0]?.delta?.tool_calls || []
      for (const toolCall of toolCalls) {
        const { index } = toolCall
        if (index === undefined) continue

        if (!finalToolCalls[index]) {
          finalToolCalls[index] = toolCall
        }

        if (!finalToolCalls[index]?.function) {
          finalToolCalls[index!]['function'] = {}
        }
        if (!finalToolCalls[index]?.function?.arguments) {
          finalToolCalls[index!]['function']['arguments'] =
            toolCall?.function?.arguments
        } else if (
          toolCall?.function?.arguments &&
          finalToolCalls[index]?.function?.arguments !==
            toolCall?.function?.arguments
        ) {
          if (finalToolCalls[index]?.function?.arguments) {
            finalToolCalls[index!]!.function!.arguments +=
              toolCall?.function?.arguments
          }
        }
      }
    }
  } catch (error) {
    // If the stream was cancelled, we still want to save the partial content
    if (error instanceof Error && error.name === 'AbortError') {
      console.debug('OpenAI completion was cancelled, saving partial content')
    } else {
      throw error
    }
  }

  if (props.onToolsCall && Object.keys(finalToolCalls).length > 0) {
    props.onToolsCall({
      tools: Object.values(finalToolCalls),
    })
  }
  if (props?.onFinalMessage) {
    await props?.onFinalMessage({
      message: {
        ...finalMessage,
        tool_calls: Object.values(
          finalToolCalls
        ) as Array<ChatCompletionMessageToolCall>,
      },
    })
  }
  if (props.debug) {
    console.debug('completion -> finalMessage:', finalMessage)
    console.debug(
      'completion -> finalToolCalls:',
      JSON.stringify(finalToolCalls)
    )
  }
  return finalMessage
}
