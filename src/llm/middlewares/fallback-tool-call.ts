import { createMiddleware, AIMessage, AIMessageChunk } from 'langchain'
import {
  getFallbackToolCalls,
  FALLBACK_TOOL_CALL_PATTERN,
} from '@/llm/fallback-tool-call'

export const fallbackToolCallMiddleware = createMiddleware({
  name: 'FallbackToolCall',
  wrapModelCall: async (params, handler) => {
    const result = await handler(params)

    console.log('[FallbackToolCall] Result type:', result?.constructor?.name)
    console.log(
      '[FallbackToolCall] Has tool_calls:',
      !!(result as any)?.tool_calls?.length
    )

    if (result && typeof result === 'object' && 'content' in result) {
      const msg = result as AIMessage
      let contentStr = ''

      if (typeof msg.content === 'string') {
        contentStr = msg.content
      } else if (Array.isArray(msg.content)) {
        contentStr = msg.content
          .map((c) => (typeof c === 'string' ? c : (c as any).text || ''))
          .join('')
      }

      const msgAny = msg as any
      const reasoningContent = msgAny.additional_kwargs?.reasoning_content || ''
      const combinedContent = contentStr + reasoningContent

      console.log('[FallbackToolCall] Content:', contentStr.substring(0, 500))
      console.log(
        '[FallbackToolCall] Reasoning:',
        reasoningContent.substring(0, 500)
      )
      console.log(
        '[FallbackToolCall] Combined content length:',
        combinedContent.length
      )
      console.log(
        '[FallbackToolCall] Pattern test - matches:',
        FALLBACK_TOOL_CALL_PATTERN.test(combinedContent)
      )

      const toolCallMatches = combinedContent.match(FALLBACK_TOOL_CALL_PATTERN)
      console.log(
        '[FallbackToolCall] Tool call matches found:',
        toolCallMatches?.length
      )
      if (toolCallMatches && toolCallMatches.length > 0) {
        for (let i = 0; i < toolCallMatches.length; i++) {
          console.log(
            `[FallbackToolCall] Match ${i}:`,
            toolCallMatches[i].substring(0, 300)
          )
          const funcBlockPattern =
            /<function(?:\s+name=["']([^"']+)["']|=([^> ]+))(?:\s+[^>]*)?>([\s\S]*?)<\/function>/
          const funcMatch = toolCallMatches[i].match(funcBlockPattern)
          console.log(`[FallbackToolCall] Func block match:`, funcMatch)
        }
      }

      const hasStructuredToolCalls = msg.tool_calls && msg.tool_calls.length > 0
      const fallbackToolCalls = getFallbackToolCalls(combinedContent)
      console.log(
        '[FallbackToolCall] Found fallback tool calls:',
        fallbackToolCalls.length
      )
      if (fallbackToolCalls.length > 0) {
        console.log(
          '[FallbackToolCall] Parsed tool calls:',
          JSON.stringify(fallbackToolCalls, null, 2)
        )
      }
      const hasFallback =
        fallbackToolCalls.length > 0 && !hasStructuredToolCalls

      if (hasFallback) {
        const cleanedContent = contentStr
          .replace(FALLBACK_TOOL_CALL_PATTERN, '')
          .trim()
        const cleanedReasoning = reasoningContent
          .replace(FALLBACK_TOOL_CALL_PATTERN, '')
          .trim()

        console.log(
          '[FallbackToolCall] Detected fallback tool calls:',
          JSON.stringify(fallbackToolCalls, null, 2)
        )

        const enhancedMsg = new AIMessageChunk({
          content: cleanedContent,
          tool_calls: fallbackToolCalls.map((tc) => ({
            id: tc.id,
            name: tc.name,
            args: tc.arguments,
          })),
          additional_kwargs: {
            ...msgAny.additional_kwargs,
            reasoning_content: cleanedReasoning,
            _fallbackToolCalls: true,
          },
        })

        console.log(
          '[FallbackToolCall] Returning enhanced msg with tool_calls:',
          JSON.stringify(enhancedMsg.tool_calls, null, 2)
        )

        return enhancedMsg
      }
    }

    return result
  },
})
