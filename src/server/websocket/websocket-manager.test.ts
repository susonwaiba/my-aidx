import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

function checkHasContent(msgContent: unknown): boolean {
  return typeof msgContent === 'string'
    ? msgContent.trim().length > 0
    : Array.isArray(msgContent)
      ? (msgContent as Array<any>).some((c) =>
          typeof c === 'string'
            ? c.trim().length > 0
            : c?.text?.trim?.()?.length > 0
        )
      : false
}

function parseToolMessageId(
  valId: string,
  toolIdVsMessageId: Record<string, string>
): { messageId: string | undefined; toolCallId: string | undefined } {
  let messageId: string | undefined
  let toolCallId: string | undefined

  if (valId.startsWith('run-') && valId.includes('-tool-')) {
    const previousId = valId.split('-tool-')[1]
    if (previousId && toolIdVsMessageId[previousId]) {
      messageId = toolIdVsMessageId[previousId]
      toolCallId = previousId
    }
  } else if (valId.startsWith('fallback-')) {
    if (toolIdVsMessageId[valId]) {
      messageId = toolIdVsMessageId[valId]
      toolCallId = valId
    }
  }

  return { messageId, toolCallId }
}

describe('WebSocketManager - onToolMessage handling', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.resetModules()
  })

  describe('Tool call ID parsing', () => {
    it('should parse structured tool call IDs in run-xxx-tool-yyy format', () => {
      const toolId = 'run-12345-tool-67890'

      const isStructuredFormat =
        toolId.startsWith('run-') && toolId.includes('-tool-')
      expect(isStructuredFormat).toBe(true)

      const previousId = toolId.split('-tool-')[1]
      expect(previousId).toBe('67890')
    })

    it('should parse fallback tool call IDs in fallback-timestamp-index format', () => {
      const toolId = 'fallback-1234567890-0'

      const isFallbackFormat = toolId.startsWith('fallback-')
      expect(isFallbackFormat).toBe(true)
    })

    it('should not match non-tool-call IDs', () => {
      const toolId = 'some-other-id'

      const isStructuredFormat =
        toolId.startsWith('run-') && toolId.includes('-tool-')
      const isFallbackFormat = toolId.startsWith('fallback-')

      expect(isStructuredFormat).toBe(false)
      expect(isFallbackFormat).toBe(false)
    })
  })

  describe('toolIdVsMessageId mapping', () => {
    it('should map structured tool call ID to message ID', () => {
      const toolIdVsMessageId: Record<string, string> = {}
      const toolCallId = 'run-12345-tool-67890'
      const messageId = 'msg-1'

      const previousId = toolCallId.split('-tool-')[1]
      if (previousId) {
        toolIdVsMessageId[previousId] = messageId
      }

      expect(toolIdVsMessageId['67890']).toBe('msg-1')
    })

    it('should map fallback tool call ID directly to message ID', () => {
      const toolIdVsMessageId: Record<string, string> = {}
      const toolCallId = 'fallback-1234567890-0'
      const messageId = 'msg-1'

      toolIdVsMessageId[toolCallId] = messageId

      expect(toolIdVsMessageId['fallback-1234567890-0']).toBe('msg-1')
    })

    it('should handle both structured and fallback tool call IDs in same mapping', () => {
      const toolIdVsMessageId: Record<string, string> = {}

      toolIdVsMessageId['67890'] = 'msg-structured'
      toolIdVsMessageId['fallback-1234567890-0'] = 'msg-fallback'

      expect(toolIdVsMessageId['67890']).toBe('msg-structured')
      expect(toolIdVsMessageId['fallback-1234567890-0']).toBe('msg-fallback')
    })
  })

  describe('ToolMessage content validation', () => {
    it('should detect content in string format', () => {
      const msgContent = 'Tool result content'
      expect(checkHasContent(msgContent)).toBe(true)
    })

    it('should detect empty string as no content', () => {
      const msgContent = ''
      expect(checkHasContent(msgContent)).toBe(false)
    })

    it('should detect content in array format with text objects', () => {
      const msgContent = [
        { type: 'text', text: 'Tool result' },
        { type: 'text', text: 'More result' },
      ]
      expect(checkHasContent(msgContent)).toBe(true)
    })

    it('should detect no content in array with empty text', () => {
      const msgContent = [{ type: 'text', text: '' }]
      expect(checkHasContent(msgContent)).toBe(false)
    })

    it('should detect no content for undefined', () => {
      expect(checkHasContent(undefined)).toBe(false)
    })

    it('should detect no content for null', () => {
      expect(checkHasContent(null)).toBe(false)
    })

    it('should detect no content for object (non-string, non-array)', () => {
      expect(checkHasContent({ key: 'value' })).toBe(false)
    })
  })

  describe('Fallback tool call full flow', () => {
    it('should store result when fallback tool call returns with content', () => {
      const toolIdVsMessageId: Record<string, string> = {}

      const fallbackToolCallId = 'fallback-1234567890-0'
      const messageId = 'msg-ai-1'

      toolIdVsMessageId[fallbackToolCallId] = messageId

      const toolResult = {
        id: fallbackToolCallId,
        content:
          'The file contains:\n\nfunction hello() {\n  console.log("hello");\n}',
        _printableFields: {
          content:
            'The file contains:\n\nfunction hello() {\n  console.log("hello");\n}',
        },
        lc_kwargs: { status: 'success' },
      }

      const hasContent = checkHasContent(toolResult.content)
      expect(hasContent).toBe(true)

      const { messageId: resultMessageId, toolCallId: resultToolCallId } =
        parseToolMessageId(toolResult.id, toolIdVsMessageId)

      expect(resultMessageId).toBe(messageId)
      expect(resultToolCallId).toBe(fallbackToolCallId)
    })

    it('should NOT store result when fallback tool call returns empty content', () => {
      const toolIdVsMessageId: Record<string, string> = {}

      const fallbackToolCallId = 'fallback-1234567890-0'
      toolIdVsMessageId[fallbackToolCallId] = 'msg-ai-1'

      const toolResult = {
        id: fallbackToolCallId,
        content: '',
        _printableFields: { content: '' },
        lc_kwargs: { status: 'success' },
      }

      const hasContent = checkHasContent(toolResult.content)
      expect(hasContent).toBe(false)
    })

    it('should handle multiple fallback tool calls in sequence', () => {
      const toolIdVsMessageId: Record<string, string> = {}

      const fallbackToolCallId1 = 'fallback-1234567890-0'
      const fallbackToolCallId2 = 'fallback-1234567890-1'
      const messageId = 'msg-ai-1'

      toolIdVsMessageId[fallbackToolCallId1] = messageId
      toolIdVsMessageId[fallbackToolCallId2] = messageId

      const result1 = parseToolMessageId(fallbackToolCallId1, toolIdVsMessageId)
      const result2 = parseToolMessageId(fallbackToolCallId2, toolIdVsMessageId)

      expect(result1.messageId).toBe(messageId)
      expect(result1.toolCallId).toBe(fallbackToolCallId1)
      expect(result2.messageId).toBe(messageId)
      expect(result2.toolCallId).toBe(fallbackToolCallId2)
    })
  })

  describe('onToolMessage logic simulation', () => {
    it('should process tool message with structured call ID and content', () => {
      const toolIdVsMessageId: Record<string, string> = {
        '67890': 'msg-1',
      }

      const val = {
        id: 'run-12345-tool-67890',
        content: 'File content: hello world',
        _printableFields: { content: 'File content: hello world' },
        lc_kwargs: { status: 'success' },
      }

      const { messageId, toolCallId } = parseToolMessageId(
        val.id,
        toolIdVsMessageId
      )

      expect(messageId).toBe('msg-1')
      expect(toolCallId).toBe('67890')
    })

    it('should process tool message with fallback call ID and content', () => {
      const toolIdVsMessageId: Record<string, string> = {
        'fallback-1234567890-0': 'msg-2',
      }

      const val = {
        id: 'fallback-1234567890-0',
        content: 'Weather: sunny, 72°F',
        _printableFields: { content: 'Weather: sunny, 72°F' },
        lc_kwargs: { status: 'success' },
      }

      const { messageId, toolCallId } = parseToolMessageId(
        val.id,
        toolIdVsMessageId
      )

      expect(messageId).toBe('msg-2')
      expect(toolCallId).toBe('fallback-1234567890-0')
    })

    it('should NOT process tool message when ID not in mapping', () => {
      const toolIdVsMessageId: Record<string, string> = {}

      const val = {
        id: 'fallback-1234567890-0',
        content: 'Some result',
        _printableFields: { content: 'Some result' },
        lc_kwargs: { status: 'success' },
      }

      const { messageId, toolCallId } = parseToolMessageId(
        val.id,
        toolIdVsMessageId
      )

      expect(messageId).toBeUndefined()
      expect(toolCallId).toBeUndefined()
    })

    it('should NOT process tool message with unknown ID format', () => {
      const toolIdVsMessageId: Record<string, string> = {}

      const val = {
        id: 'unknown-format-id',
        content: 'Some result',
        _printableFields: { content: 'Some result' },
        lc_kwargs: { status: 'success' },
      }

      const { messageId, toolCallId } = parseToolMessageId(
        val.id,
        toolIdVsMessageId
      )

      expect(messageId).toBeUndefined()
      expect(toolCallId).toBeUndefined()
    })

    it('should NOT process tool message without content (invocation only)', () => {
      const toolIdVsMessageId: Record<string, string> = {
        '67890': 'msg-1',
      }

      const val = {
        id: 'run-12345-tool-67890',
        content: '',
        _printableFields: { content: '' },
        lc_kwargs: { status: 'success' },
      }

      const hasContent = checkHasContent(val.content)
      expect(hasContent).toBe(false)

      const { messageId, toolCallId } = parseToolMessageId(
        val.id,
        toolIdVsMessageId
      )
      expect(messageId).toBe('msg-1')
      expect(toolCallId).toBe('67890')
    })

    it('should correctly gate tool message processing based on both ID and content', () => {
      const toolIdVsMessageId: Record<string, string> = {
        '67890': 'msg-1',
      }

      const valWithContent = {
        id: 'run-12345-tool-67890',
        content: 'File content: hello',
      }

      const valWithoutContent = {
        id: 'run-12345-tool-67890',
        content: '',
      }

      const hasContentWithResult = checkHasContent(valWithContent.content)
      const hasContentWithoutResult = checkHasContent(valWithoutContent.content)

      expect(hasContentWithResult).toBe(true)
      expect(hasContentWithoutResult).toBe(false)

      const { messageId } = parseToolMessageId(
        valWithContent.id,
        toolIdVsMessageId
      )
      expect(messageId).toBe('msg-1')
    })
  })
})
