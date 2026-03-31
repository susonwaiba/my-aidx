import { createMiddleware, AIMessage, AIMessageChunk } from 'langchain'
import {
  getFallbackToolCalls,
  FALLBACK_TOOL_CALL_PATTERN,
} from '@/llm/fallback-tool-call'

export const fallbackToolCallMiddleware = createMiddleware({
  name: 'FallbackToolCall',
  wrapModelCall: async (_params, handler) => {
    const result = await handler(_params)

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

      const hasStructuredToolCalls = msg.tool_calls && msg.tool_calls.length > 0
      const fallbackToolCalls = getFallbackToolCalls(combinedContent)
      const hasFallback =
        fallbackToolCalls.length > 0 && !hasStructuredToolCalls

      if (hasFallback) {
        const cleanedContent = contentStr
          .replace(FALLBACK_TOOL_CALL_PATTERN, '')
          .trim()
        const cleanedReasoning = reasoningContent
          .replace(FALLBACK_TOOL_CALL_PATTERN, '')
          .trim()

        return new AIMessageChunk({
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
      }
    }

    return result
  },
})
