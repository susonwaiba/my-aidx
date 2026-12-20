import { describe, expect, it, vi } from 'vitest'

vi.mock('@/api/lib/prisma', () => ({ prisma: {} }))

const {
  claudeModelsFromCatalog,
  geminiModelsFromCatalog,
  parseCodexModels,
  parseCursorAgentModels,
  parseOpencodeModels,
} = await import('@/llm/services/sync-code-harness-model')

describe('parseOpencodeModels', () => {
  it('splits provider/model at the first slash', () => {
    expect(
      parseOpencodeModels(
        'ollama/qwen3.5:9b\nnvidia/openai/gpt-oss-120b\n\nnot a model\n'
      )
    ).toEqual([
      { code: 'qwen3.5:9b', provider: 'ollama', label: 'Qwen3.5:9b' },
      {
        code: 'openai/gpt-oss-120b',
        provider: 'nvidia',
        label: 'Openai Gpt Oss 120b',
      },
    ])
  })
})

describe('parseCodexModels', () => {
  it('reads slug and display name', () => {
    const out = JSON.stringify({
      models: [
        { slug: 'gpt-6-astra', display_name: 'GPT-6-Astra' },
        { slug: 'gpt-6-luna' },
        { slug: 'codex-auto-review', visibility: 'hide' },
        { display_name: 'no slug' },
      ],
    })
    expect(parseCodexModels(out)).toEqual([
      { code: 'gpt-6-astra', provider: 'codex', label: 'GPT-6-Astra' },
      { code: 'gpt-6-luna', provider: 'codex', label: 'Gpt 6 Luna' },
    ])
  })

  it('rejects unexpected output', () => {
    expect(() => parseCodexModels('{}')).toThrow(/Unexpected/)
  })
})

describe('parseCursorAgentModels', () => {
  it('reads code and label, dropping the trailing note', () => {
    const out =
      'Available models\n\nauto - Auto\ngpt-5 - GPT-5 (current)\nTip: use --model\n'
    expect(parseCursorAgentModels(out)).toEqual([
      { code: 'auto', provider: 'cursor_agent', label: 'Auto' },
      { code: 'gpt-5', provider: 'cursor_agent', label: 'GPT-5' },
    ])
  })

  it('returns nothing when the account has no models', () => {
    expect(
      parseCursorAgentModels('No models available for this account.\n')
    ).toEqual([])
  })
})

const catalog = {
  anthropic: {
    'claude-opus-5-5': { name: 'Claude Opus 5.5' },
    'claude-haiku-4-5-20251001': { name: 'Claude Haiku 4.5' },
    'claude-opus-4-5': { name: 'Claude Opus 4.5', status: 'deprecated' },
  },
  google: {
    'gemini-4-neon': {
      name: 'Gemini 4 Neon',
      modalities: { output: ['text'] },
    },
    'gemini-3.5-flash': {
      name: 'Gemini 3.5 Flash',
      status: 'deprecated',
      modalities: { output: ['text'] },
    },
    'gemini-3-pro-image': {
      type: 'image',
      modalities: { output: ['text', 'image'] },
    },
    'gemini-embedding-2': {
      type: 'embedding',
      modalities: { output: ['text'] },
    },
    'gemma-4-31b-it': { modalities: { output: ['text'] } },
  },
}

describe('claudeModelsFromCatalog', () => {
  it('lists aliases then current full names', () => {
    expect(claudeModelsFromCatalog(catalog).map((m) => m.code)).toEqual([
      'fable',
      'opus',
      'sonnet',
      'haiku',
      'claude-opus-5-5',
    ])
  })

  it('still lists aliases without the catalog', () => {
    expect(claudeModelsFromCatalog(null).map((m) => m.code)).toEqual([
      'fable',
      'opus',
      'sonnet',
      'haiku',
    ])
  })
})

describe('geminiModelsFromCatalog', () => {
  it('keeps current Gemini text models only', () => {
    expect(geminiModelsFromCatalog(catalog)).toEqual([
      { code: 'gemini-4-neon', provider: 'gemini', label: 'Gemini 4 Neon' },
    ])
  })
})
