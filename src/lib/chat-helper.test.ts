import { describe, it, expect } from 'vitest'
import {
  mergeMessageResponseJson,
  mergeMessageWithData,
  replaceMessageWithData,
  safeMarkdownString,
} from './chat-helper'

describe('safeMarkdownString', () => {
  it('returns empty string for nullish', () => {
    expect(safeMarkdownString(undefined)).toBe('')
    expect(safeMarkdownString(null)).toBe('')
  })

  it('returns strings unchanged', () => {
    expect(safeMarkdownString('hi')).toBe('hi')
  })
})

describe('mergeMessageResponseJson', () => {
  it('returns r2 when r1 is null/undefined', () => {
    const r1 = null
    const r2 = { content: 'hello', name: 'test' }
    expect(mergeMessageResponseJson(r1, r2)).toEqual(r2)
  })

  it('merges content from both messages', () => {
    const r1 = { content: 'Hello ' }
    const r2 = { content: 'World' }
    const result = mergeMessageResponseJson(r1, r2)
    expect(result.content).toBe('Hello World')
  })

  it('expects stream chunks to be deltas (code harness); cumulative payloads duplicate text', () => {
    let acc = mergeMessageResponseJson(null, { content: 'a' })
    acc = mergeMessageResponseJson(acc, { content: 'b' })
    acc = mergeMessageResponseJson(acc, { content: 'c' })
    expect(acc.content).toBe('abc')

    const bad = mergeMessageResponseJson(
      mergeMessageResponseJson(null, { content: 'a' }),
      { content: 'ab' },
    )
    expect(mergeMessageResponseJson(bad, { content: 'abc' }).content).toBe(
      'aababc',
    )
  })

  it('does not stringify undefined as "undefined" when merging content', () => {
    const r1 = { content: 'A' }
    const r2 = { content: undefined }
    expect(mergeMessageResponseJson(r1, r2).content).toBe('A')
    const r3 = { content: undefined }
    const r4 = { content: 'B' }
    expect(mergeMessageResponseJson(r3, r4).content).toBe('B')
  })

  it('does not stringify undefined as "undefined" when merging content', () => {
    const r1 = { content: 'Hi' }
    const r2 = { content: undefined }
    expect(mergeMessageResponseJson(r1, r2).content).toBe('Hi')
    const r3 = { content: undefined }
    const r4 = { content: 'there' }
    expect(mergeMessageResponseJson(r3, r4).content).toBe('there')
  })

  it('merges reasoning_content from additional_kwargs', () => {
    const r1 = {
      content: 'Hello',
      additional_kwargs: { reasoning_content: 'Thinking ' },
    }
    const r2 = {
      content: 'World',
      additional_kwargs: { reasoning_content: 'More thinking' },
    }
    const result = mergeMessageResponseJson(r1, r2)
    expect(result.additional_kwargs?.reasoning_content).toBe(
      'Thinking More thinking'
    )
  })

  it('preserves reasoning_content when r2 has none', () => {
    const r1 = {
      content: 'Hello',
      additional_kwargs: { reasoning_content: 'Thinking' },
    }
    const r2 = { content: 'World', additional_kwargs: {} }
    const result = mergeMessageResponseJson(r1, r2)
    expect(result.additional_kwargs?.reasoning_content).toBe('Thinking')
  })

  it('uses r2 tool_calls when r2 has them', () => {
    const r1 = { content: 'Hello', tool_calls: [{ id: '1' }] }
    const r2 = { content: 'World', tool_calls: [{ id: '2' }] }
    const result = mergeMessageResponseJson(r1, r2)
    expect(result.tool_calls).toEqual([{ id: '2' }])
  })

  it('uses r1 tool_calls when r2 has none', () => {
    const r1 = { content: 'Hello', tool_calls: [{ id: '1' }] }
    const r2 = { content: 'World' }
    const result = mergeMessageResponseJson(r1, r2)
    expect(result.tool_calls).toEqual([{ id: '1' }])
  })

  it('merges usage_metadata', () => {
    const r1 = { content: 'Hello', usage_metadata: { input: 5 } }
    const r2 = { content: 'World', usage_metadata: { output: 10 } }
    const result = mergeMessageResponseJson(r1, r2)
    expect(result.usage_metadata).toEqual({ output: 10 })
  })
})

describe('mergeMessageWithData', () => {
  const createMessage = (partial: Record<string, unknown> = {}) => {
    return {
      id: 'msg-1',
      userId: 'user-1',
      projectId: 'project-1',
      chatId: 'chat-1',
      content: '',
      reasoning: null,
      role: 'user',
      model: 'gpt-4',
      isSummarized: false,
      rawResponseJson: null,
      rawToolCallJson: null,
      responseJson: null,
      toolCallJson: null,
      tokenUsage: 0,
      like: 0,
      parentMessageId: null,
      rootMessageId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      MessageTool: [] as any[],
      ...partial,
    }
  }

  it('returns message unchanged when data is empty', () => {
    const message = createMessage({ content: 'Hello', reasoning: 'Thinking' })
    const result = mergeMessageWithData(message, {})
    expect(result.content).toBe('Hello')
    expect(result.reasoning).toBe('Thinking')
  })

  it('merges reasoning content', () => {
    const message = createMessage({ content: 'Hello', reasoning: 'Thinking ' })
    const result = mergeMessageWithData(message, { reasoning: 'more' })
    expect(result.reasoning).toBe('Thinking more')
  })

  it('sets reasoning when initially null', () => {
    const message = createMessage({ content: 'Hello', reasoning: null })
    const result = mergeMessageWithData(message, { reasoning: 'Thinking' })
    expect(result.reasoning).toBe('Thinking')
  })

  it('merges content', () => {
    const message = createMessage({ content: 'Hello ' })
    const result = mergeMessageWithData(message, { content: 'World' })
    expect(result.content).toBe('Hello World')
  })

  it('merges responseJson', () => {
    const message = createMessage({
      content: 'Hello',
      responseJson: { content: 'Part1' },
    })
    const result = mergeMessageWithData(message, {
      responseJson: { content: 'Part2', name: 'test' },
    })
    expect((result.responseJson as { content: string })?.content).toBe(
      'Part1Part2'
    )
    expect((result.responseJson as { name: string })?.name).toBe('test')
  })

  it('sets responseJson when initially null', () => {
    const message = createMessage({ content: 'Hello', responseJson: null })
    const result = mergeMessageWithData(message, {
      responseJson: { content: 'World' },
    })
    expect(result.responseJson).toEqual({ content: 'World' })
  })

  it('adds new MessageTools to existing array', () => {
    const message = createMessage({
      content: 'Hello',
      MessageTool: [{ id: '1', toolCallId: 'call1' } as any],
    })
    const result = mergeMessageWithData(message, {
      MessageTool: [{ id: '2', toolCallId: 'call2' } as any],
    })
    expect(result.MessageTool).toHaveLength(2)
    expect(result.MessageTool?.[1]?.id).toBe('2')
  })

  it('does not duplicate existing MessageTools', () => {
    const message = createMessage({
      content: 'Hello',
      MessageTool: [{ id: '1', toolCallId: 'call1' } as any],
    })
    const result = mergeMessageWithData(message, {
      MessageTool: [{ id: '1', toolCallId: 'call1' } as any],
    })
    expect(result.MessageTool).toHaveLength(1)
  })

  it('sets MessageTool array when initially undefined', () => {
    const message = createMessage({ content: 'Hello' })
    const result = mergeMessageWithData(message, {
      MessageTool: [{ id: '1', toolCallId: 'call1' } as any],
    })
    expect(result.MessageTool).toHaveLength(1)
    expect(result.MessageTool?.[0]?.id).toBe('1')
  })
})

describe('replaceMessageWithData', () => {
  const createMessage = (partial: Record<string, unknown> = {}) => {
    return {
      id: 'msg-1',
      userId: 'user-1',
      projectId: 'project-1',
      chatId: 'chat-1',
      content: '',
      reasoning: null,
      role: 'assistant',
      model: 'gpt-4',
      isSummarized: false,
      rawResponseJson: null,
      rawToolCallJson: null,
      responseJson: null,
      toolCallJson: null,
      tokenUsage: 0,
      like: 0,
      parentMessageId: null,
      rootMessageId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      MessageTool: [] as { id: string; toolCallId: string; responseJson?: unknown }[],
      ...partial,
    }
  }

  it('replaces MessageTool entry in place when id matches', () => {
    const message = createMessage({
      MessageTool: [
        { id: 't1', toolCallId: 'c1', responseJson: { a: 1 } },
        { id: 't2', toolCallId: 'c2' },
      ],
    })
    const result = replaceMessageWithData(message, {
      MessageTool: [{ id: 't1', toolCallId: 'c1', responseJson: { b: 2 } }],
    })
    expect(result.MessageTool).toHaveLength(2)
    expect(result.MessageTool?.[0]).toEqual({
      id: 't1',
      toolCallId: 'c1',
      responseJson: { b: 2 },
    })
    expect(result.MessageTool?.[1]?.id).toBe('t2')
  })

  it('appends MessageTool when id is new', () => {
    const message = createMessage({
      MessageTool: [{ id: 't1', toolCallId: 'c1' }],
    })
    const result = replaceMessageWithData(message, {
      MessageTool: [{ id: 't2', toolCallId: 'c2' }],
    })
    expect(result.MessageTool).toHaveLength(2)
    expect(result.MessageTool?.map((t) => t.id)).toEqual(['t1', 't2'])
  })

  it('appends tools without id instead of replacing the whole array', () => {
    const message = createMessage({
      MessageTool: [{ id: 't1', toolCallId: 'c1' }],
    })
    const result = replaceMessageWithData(message, {
      MessageTool: [{ toolCallId: 'c-new' } as { id?: string; toolCallId: string }],
    })
    expect(result.MessageTool).toHaveLength(2)
  })
})
