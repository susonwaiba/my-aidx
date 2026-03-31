import { describe, it, expect, vi } from 'vitest'
import { AIMessageChunk } from '@langchain/core/messages'
import {
  getFallbackToolCalls,
  FALLBACK_TOOL_CALL_PATTERN,
} from './fallback-tool-call'

vi.mock('../lib/llmConfig', () => ({}))
vi.mock('../env', () => ({
  env: {
    ANTHROPIC_API_KEY: 'test-key',
    OPENAI_API_KEY: 'test-key',
    NEXT_PUBLIC_APP_KEY: 'test-key',
    NEXT_PUBLIC_BASE_URL: 'http://localhost:3000',
    NEXT_PUBLIC_API_BASE_URL: 'http://localhost:3000',
  },
}))

const { createFallbackHandlingModel } = await import('./completion')

describe('createFallbackHandlingModel', () => {
  it('should pass through normal messages without fallback tool calls', async () => {
    const mockModel = {
      invoke: vi.fn().mockResolvedValue(
        new AIMessageChunk({
          content: 'Hello, how can I help you?',
        })
      ),
    } as any

    const wrappedModel = createFallbackHandlingModel(mockModel)
    const result = await wrappedModel.invoke([{ role: 'user', content: 'Hi' }])

    expect(result.content).toBe('Hello, how can I help you?')
    expect(mockModel.invoke).toHaveBeenCalled()
  })

  it('should detect and parse fallback tool calls from content', async () => {
    const mockModel = {
      invoke: vi.fn().mockResolvedValue(
        new AIMessageChunk({
          content:
            'I will read that file for you<tool_call><function name="read_file"><parameter name="relativePath">src/utils/helper.ts</parameter></function></tool_call>',
        })
      ),
    } as any

    const wrappedModel = createFallbackHandlingModel(mockModel)
    const result = await wrappedModel.invoke([
      { role: 'user', content: 'Read that file' },
    ])

    expect(result.content).toBe('I will read that file for you')
    expect(result.tool_calls).toHaveLength(1)
    expect(result.tool_calls?.[0].name).toBe('read_file')
    expect(result.tool_calls?.[0].args).toEqual({
      relativePath: 'src/utils/helper.ts',
    })
    expect(result.additional_kwargs?._fallbackToolCalls).toBe(true)
  })

  it('should not override structured tool calls with fallback', async () => {
    const mockModel = {
      invoke: vi.fn().mockResolvedValue(
        new AIMessageChunk({
          content: 'Let me use a tool',
          tool_calls: [
            {
              id: 'call-123',
              name: 'calculator',
              args: { expression: '2+2' },
            },
          ],
        })
      ),
    } as any

    const wrappedModel = createFallbackHandlingModel(mockModel)
    const result = await wrappedModel.invoke([
      { role: 'user', content: 'Calculate' },
    ])

    expect(result.tool_calls).toHaveLength(1)
    expect(result.tool_calls?.[0].name).toBe('calculator')
    expect(result.tool_calls?.[0].args).toEqual({ expression: '2+2' })
    expect(result.additional_kwargs?._fallbackToolCalls).toBeUndefined()
  })

  it('should handle reasoning_content with fallback tool calls', async () => {
    const mockModel = {
      invoke: vi.fn().mockResolvedValue(
        new AIMessageChunk({
          content: 'I should read that file',
          additional_kwargs: {
            reasoning_content:
              'The user wants to see the file content. I need to use the read_file tool.<tool_call><function name="read_file"><parameter name="relativePath">src/main.ts</parameter></function></tool_call>',
          },
        })
      ),
    } as any

    const wrappedModel = createFallbackHandlingModel(mockModel)
    const result = await wrappedModel.invoke([
      { role: 'user', content: 'Show me main.ts' },
    ])

    expect(result.content).toBe('I should read that file')
    expect(result.additional_kwargs?.reasoning_content).toBe(
      'The user wants to see the file content. I need to use the read_file tool.'
    )
    expect(result.tool_calls).toHaveLength(1)
    expect(result.tool_calls?.[0].name).toBe('read_file')
  })
})

describe('getFallbackToolCalls', () => {
  it('should extract tool calls from XML content', () => {
    const content =
      'I will read that file<tool_call><function name="read_file"><parameter name="relativePath">src/utils.ts</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)

    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('read_file')
    expect(result[0].arguments).toEqual({ relativePath: 'src/utils.ts' })
  })

  it('should return empty array when no tool calls', () => {
    const content = 'Just a regular response without tools'
    const result = getFallbackToolCalls(content)

    expect(result).toHaveLength(0)
  })

  it('should extract multiple tool calls', () => {
    const content =
      '<tool_call><function name="read_file"><parameter name="relativePath">a.ts</parameter></function></tool_call> and <tool_call><function name="calculator"><parameter name="expression">1+1</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)

    expect(result).toHaveLength(2)
    expect(result[0].name).toBe('read_file')
    expect(result[1].name).toBe('calculator')
  })
})

describe('Fallback tool call integration', () => {
  it('should produce tool_calls in format langchain expects', async () => {
    const mockModel = {
      invoke: vi.fn().mockResolvedValue(
        new AIMessageChunk({
          content:
            'Reading file<tool_call><function name="read_file"><parameter name="relativePath">test.ts</parameter></function></tool_call>',
        })
      ),
    } as any

    const wrappedModel = createFallbackHandlingModel(mockModel)
    const result = await wrappedModel.invoke([
      { role: 'user', content: 'read test' },
    ])

    expect(result.tool_calls).toBeDefined()
    expect(result.tool_calls?.length).toBe(1)

    const tc = result.tool_calls![0]
    expect(tc.id).toBeDefined()
    expect(tc.name).toBe('read_file')
    expect(tc.args).toEqual({ relativePath: 'test.ts' })

    expect(FALLBACK_TOOL_CALL_PATTERN.test(result.content as string)).toBe(
      false
    )
    expect(result.content).not.toContain('<tool_call>')
    expect(result.content).not.toContain('</tool_call>')
  })

  it('should clean both content and reasoning_content', async () => {
    const mockModel = {
      invoke: vi.fn().mockResolvedValue(
        new AIMessageChunk({
          content: 'Result',
          additional_kwargs: {
            reasoning_content:
              'Need file<tool_call><function name="read_file"><parameter name="relativePath">a.ts</parameter></function></tool_call>',
          },
        })
      ),
    } as any

    const wrappedModel = createFallbackHandlingModel(mockModel)
    const result = await wrappedModel.invoke([
      { role: 'user', content: 'read' },
    ])

    expect(result.content).toBe('Result')
    expect(result.additional_kwargs?.reasoning_content).toBe('Need file')
    expect(result.tool_calls?.[0].args).toEqual({ relativePath: 'a.ts' })
  })
})
