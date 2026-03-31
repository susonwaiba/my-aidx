import { describe, it, expect } from 'vitest'
import {
  getFallbackToolCalls,
  FALLBACK_TOOL_CALL_PATTERN,
} from './fallback-tool-call'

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
