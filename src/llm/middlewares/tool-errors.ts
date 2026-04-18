import { createMiddleware, ToolMessage } from 'langchain'

export const toolErrorsMiddleware = createMiddleware({
  name: 'HandleToolErrors',
  wrapToolCall: async (request, handler) => {
    try {
      return await handler(request)
    } catch (error) {
      const errorMessage = error instanceof Error 
        ? error.message 
        : String(error)
      const truncatedMessage = errorMessage.length > 500 
        ? errorMessage.slice(0, 500) + '...' 
        : errorMessage
      
      return new ToolMessage({
        content: `Tool error: Please check your input and try again. (${truncatedMessage})`,
        tool_call_id: request.toolCall.id ?? 'unknown',
        status: 'error',
      })
    }
  },
})
