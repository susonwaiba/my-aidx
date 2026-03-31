import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AIMessageChunk, ToolMessage } from '@langchain/core/messages'
import {
  getFallbackToolCalls,
  FALLBACK_TOOL_CALL_PATTERN,
} from './fallback-tool-call'
import { createCompletion, CreateCompletionProps } from './completion'

const parseFallbackToolCalls = (content: string) => {
  const matches = content.match(FALLBACK_TOOL_CALL_PATTERN) || []
  const toolCalls: any[] = []
  matches.forEach((match, index) => {
    const funcMatch = match.match(
      /<function\s+name=["']([^"']+)["']>([\s\S]*?)<\/function>/
    )
    if (funcMatch) {
      const name = funcMatch[1]
      const body = funcMatch[2]
      const args: Record<string, unknown> = {}
      const paramMatches = body.matchAll(
        /<parameter\s+name=["']([^"']+)["']>([\s\S]*?)<\/parameter>/g
      )
      for (const pm of paramMatches) {
        args[pm[1]] = pm[2].trim()
      }
      toolCalls.push({ id: `fallback-${Date.now()}-${index}`, name, args })
    }
  })
  return toolCalls
}

const mockStreamWithFallback = (content: string) => ({
  stream: async function* () {
    const toolCalls = parseFallbackToolCalls(content)
    const hasFallback = toolCalls.length > 0
    yield [
      'messages',
      [
        new AIMessageChunk({
          content: content.replace(FALLBACK_TOOL_CALL_PATTERN, '').trim(),
          ...(hasFallback ? { tool_calls: toolCalls } : {}),
          additional_kwargs: {
            _fallbackToolCalls: hasFallback,
          },
        }),
        { langgraph_node: 'model_request' },
      ],
    ]
    yield [
      'updates',
      {
        model_request: {
          messages: [
            {
              type: 'ai',
              name: 'model',
              content,
              ...(hasFallback ? { tool_calls: toolCalls } : {}),
              additional_kwargs: {
                _fallbackToolCalls: hasFallback,
              },
            },
          ],
        },
      },
    ]
  },
})

vi.mock('../lib/llmConfig', () => ({
  LLM_CONFIGS: {
    'claude-sonnet-4-20250514': {
      features: { tools: true },
    },
  },
  LLMProvider: {
    ANTHROPIC: 'anthropic',
    OPENAI: 'openai',
    OLLAMA: 'ollama',
    NVIDIA: 'nvidia',
  },
}))
vi.mock('../env', () => ({
  env: {
    ANTHROPIC_API_KEY: 'test-key',
    OPENAI_API_KEY: 'test-key',
    NEXT_PUBLIC_APP_KEY: 'test-key',
    NEXT_PUBLIC_BASE_URL: 'http://localhost:3000',
    NEXT_PUBLIC_API_BASE_URL: 'http://localhost:3000',
  },
}))
vi.mock('langchain', async () => {
  const actual = await vi.importActual('langchain')
  return {
    ...actual,
    createAgent: vi.fn().mockImplementation(() => {
      return mockStreamWithFallback(
        'Reading file<tool_call><function name="read_file"><parameter name="relativePath">src/utils.ts</parameter></function></tool_call>'
      )
    }),
  }
})

describe('Fallback tool call with onToolMessage', () => {
  let onFinalMessageMock: any
  let onToolMessageMock: any

  beforeEach(() => {
    onFinalMessageMock = vi.fn()
    onToolMessageMock = vi.fn()
  })

  it('should call onToolMessage for fallback tool calls with matching tool_call_id', async () => {
    const props: CreateCompletionProps = {
      messages: [{ role: 'user', content: 'Read the file src/utils.ts' }],
      model: 'claude-sonnet-4-20250514',
      onFinalMessage: onFinalMessageMock,
      onToolMessage: onToolMessageMock,
    }

    await createCompletion(props)

    expect(onFinalMessageMock).toHaveBeenCalled()
    const finalMessage = onFinalMessageMock.mock.calls[0][0]
    expect(finalMessage.tool_calls).toBeDefined()
    expect(finalMessage.tool_calls?.length).toBe(1)

    const toolCallId = finalMessage.tool_calls?.[0].id
    expect(toolCallId).toBeDefined()
    expect(toolCallId).toMatch(/^fallback-\d+-\d+$/)

    expect(onToolMessageMock).toHaveBeenCalled()
    const toolMessage = onToolMessageMock.mock.calls[0][0]
    expect(toolMessage.tool_call_id).toBe(toolCallId)
    expect(toolMessage.content).toBeDefined()
  })

  it('should handle multiple fallback tool calls with corresponding tool messages', async () => {
    const { createAgent } = await import('langchain')
    ;(createAgent as ReturnType<typeof vi.fn>).mockImplementation(() => {
      return mockStreamWithFallback(
        '<tool_call><function name="read_file"><parameter name="relativePath">a.ts</parameter></function></tool_call> and <tool_call><function name="calculator"><parameter name="expression">1+1</parameter></function></tool_call>'
      )
    })

    const props: CreateCompletionProps = {
      messages: [{ role: 'user', content: 'Read file and calculate' }],
      model: 'claude-sonnet-4-20250514',
      onFinalMessage: onFinalMessageMock,
      onToolMessage: onToolMessageMock,
    }

    await createCompletion(props)

    expect(onFinalMessageMock).toHaveBeenCalled()
    const finalMessage = onFinalMessageMock.mock.calls[0][0]
    const toolCalls = finalMessage.tool_calls || []
    expect(toolCalls.length).toBe(2)

    const toolCallIds = toolCalls.map((tc: any) => tc.id)
    expect(onToolMessageMock).toHaveBeenCalledTimes(2)

    const calledToolCallIds = onToolMessageMock.mock.calls.map(
      (call: any[]) => call[0].tool_call_id
    )
    expect(calledToolCallIds).toContain(toolCallIds[0])
    expect(calledToolCallIds).toContain(toolCallIds[1])
  })
})

describe('extractToolCallsFromContent', () => {
  it('should parse basic parameter tags', () => {
    const content =
      '<tool_call><function name="read_file"><parameter name="relativePath">src/utils.ts</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('read_file')
    expect(result[0].arguments).toEqual({ relativePath: 'src/utils.ts' })
  })

  it('should parse multiple parameters', () => {
    const content =
      '<tool_call><function name="search"><parameter name="query">test</parameter><parameter name="limit">10</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments).toEqual({ query: 'test', limit: '10' })
  })

  it('should handle HTML content in parameter values', () => {
    const content =
      '<tool_call><function name="send_message"><parameter name="content"><div><p>Hello</p></div></parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments.content).toContain('<div>')
    expect(result[0].arguments.content).toContain('<p>Hello</p>')
  })

  it('should handle escaped HTML entities', () => {
    const content =
      '<tool_call><function name="search"><parameter name="query">&lt;script&gt;alert(1)&lt;/script&gt;</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments.query).toBe('<script>alert(1)</script>')
  })

  it('should handle CDATA sections', () => {
    const content =
      '<tool_call><function name="read_file"><parameter name="content"><![CDATA[<html><body>Test</body></html>]]></parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments.content).toContain('<html>')
  })

  it('should handle multi-line content', () => {
    const content =
      '<tool_call><function name="write_file"><parameter name="content">line1\nline2\nline3</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments.content).toContain('line1')
  })

  it('should handle parameter=value syntax', () => {
    const content =
      '<tool_call><function=read_file><parameter=relativePath>src/utils.ts</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].name).toBe('read_file')
    expect(result[0].arguments.relativePath).toBe('src/utils.ts')
  })

  it('should handle generic tag syntax', () => {
    const content =
      '<tool_call><function name="test"><arg1>value1</arg1><arg2>value2</arg2></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments).toEqual({ arg1: 'value1', arg2: 'value2' })
  })

  it('should handle HTML tags in arguments as content', () => {
    const content =
      '<tool_call><function name="test"><parameter name="html"><div></div></parameter><parameter name="text">hello</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments.html).toBe('<div></div>')
    expect(result[0].arguments.text).toBe('hello')
  })

  it('should handle empty parameters', () => {
    const content =
      '<tool_call><function name="test"><parameter name="empty"></parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments.empty).toBe('')
  })

  it('should handle multiple tool calls in content', () => {
    const content =
      'First <tool_call><function name="tool1"><parameter name="a">1</parameter></function></tool_call> then <tool_call><function name="tool2"><parameter name="b">2</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result).toHaveLength(2)
    expect(result[0].name).toBe('tool1')
    expect(result[0].arguments.a).toBe('1')
    expect(result[1].name).toBe('tool2')
    expect(result[1].arguments.b).toBe('2')
  })

  it('should handle newlines after opening parameter tag', () => {
    const content =
      '<tool_call><function name="write_file"><parameter name="content">\nHello World</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments.content).toBe('Hello World')
  })

  it('should handle newlines before closing parameter tag', () => {
    const content =
      '<tool_call><function name="write_file"><parameter name="content">Hello World\n</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments.content).toBe('Hello World')
  })

  it('should handle newlines both after opening and before closing parameter tag', () => {
    const content =
      '<tool_call><function name="write_file"><parameter name="content">\nHello World\n</parameter></function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments.content).toBe('Hello World')
  })

  it('should handle multiple parameters with newlines', () => {
    const content =
      '<tool_call><function name="search">\n<parameter name="query">\ntest query\n</parameter>\n<parameter name="limit">\n10\n</parameter>\n</function></tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].arguments.query).toBe('test query')
    expect(result[0].arguments.limit).toBe('10')
  })

  it('should handle newlines in function block', () => {
    const content =
      '<tool_call>\n<function name="read_file">\n<parameter name="relativePath">src/utils.ts</parameter>\n</function>\n</tool_call>'
    const result = getFallbackToolCalls(content)
    expect(result[0].name).toBe('read_file')
    expect(result[0].arguments.relativePath).toBe('src/utils.ts')
  })
})
