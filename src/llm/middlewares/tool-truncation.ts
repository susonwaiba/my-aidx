import {
  createMiddleware,
  ToolMessage,
  AIMessage,
  BaseMessage,
} from 'langchain'

export const getToolTruncationMiddleware = (maxToolResults: number = 10) => {
  const validatedMax = typeof maxToolResults === 'number' && maxToolResults >= 0 
    ? Math.min(maxToolResults, 1000) 
    : 10
  
  return createMiddleware({
    name: 'ToolSummaryTruncation',
    wrapModelCall: async (params, handler) => {
      const messages: BaseMessage[] = params.messages || []

      // 1. Find all ToolMessages
      const toolMessages = messages.filter(
        (m): m is ToolMessage => m._getType() === 'tool'
      )

      if (toolMessages.length > validatedMax) {
        const overflowCount = toolMessages.length - validatedMax
        const idsToSummarize = toolMessages
          .slice(0, overflowCount)
          .map((m) => m.tool_call_id)

        const summaries: string[] = []

        // 2. Filter messages and collect summary info
        const cleanedMessages = messages.filter((m) => {
          if (m._getType() === 'ai') {
            const aiMsg = m as AIMessage
            // Check if this AI message contains a tool call we are summarizing
            const relevantCalls = aiMsg.tool_calls?.filter((tc) =>
              tc.id !== undefined && idsToSummarize.includes(tc.id)
            )

            if (relevantCalls && relevantCalls.length > 0) {
              relevantCalls.forEach((tc) => {
                summaries.push(
                  `- Called ${tc.name} with args: ${JSON.stringify(tc.args)}`
                )
              })
              // Remove the AI message entirely if it only contained these tool calls
              return false
            }
          }

          if (m._getType() === 'tool') {
            return !idsToSummarize.includes((m as ToolMessage).tool_call_id)
          }

          return true
        })

        return await handler({ ...params, messages: cleanedMessages })
      }

      return await handler(params)
    },
  })
}
