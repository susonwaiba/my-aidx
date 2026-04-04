import { describe, it, expect } from 'vitest'
import { resolveHarnessMessageModel } from '@/lib/harness-message-model'
import type { LlmHiLikeResponse } from '@/llm/tools/claude-code-stream-json'

function minimalLlm(overrides: Partial<LlmHiLikeResponse>): LlmHiLikeResponse {
  return {
    id: 'x',
    name: 'model',
    content: '',
    tool_calls: [],
    usage_metadata: {
      input_tokens: 0,
      total_tokens: 0,
      output_tokens: 0,
      input_token_details: {},
      output_token_details: {},
    },
    tool_call_chunks: [],
    additional_kwargs: {},
    response_metadata: {},
    invalid_tool_calls: [],
    ...overrides,
  }
}

describe('resolveHarnessMessageModel', () => {
  it('uses response_metadata.model when present', () => {
    const llm = minimalLlm({
      response_metadata: { model: 'Composer 2 Fast' },
    })
    expect(
      resolveHarnessMessageModel(llm, { codeHarnessModel: 'gpt-5' }, 'claude-3')
    ).toBe('Composer 2 Fast')
  })

  it('uses codeHarnessModel when stream has no model and config is not auto', () => {
    expect(
      resolveHarnessMessageModel(
        minimalLlm({}),
        { codeHarnessModel: 'gpt-5.3-codex' },
        'claude-3'
      )
    ).toBe('gpt-5.3-codex')
  })

  it('falls back to chat model when stream and harness model are absent or auto', () => {
    expect(
      resolveHarnessMessageModel(
        minimalLlm({}),
        { codeHarnessModel: 'auto' },
        'claude-3'
      )
    ).toBe('claude-3')
    expect(resolveHarnessMessageModel(undefined, {}, 'claude-3')).toBe('claude-3')
  })
})
