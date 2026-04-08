import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readProjectAgentsMdSnippet } from './load-project-agents-md'

const mocks = vi.hoisted(() => ({
  fileByteSize: vi.fn(),
  readUtf8File: vi.fn(),
}))

vi.mock('@/llm/tools/project-fs', () => ({
  fileByteSize: mocks.fileByteSize,
  readUtf8File: mocks.readUtf8File,
}))

describe('readProjectAgentsMdSnippet', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fileByteSize.mockReset()
    mocks.readUtf8File.mockReset()
  })

  it('returns undefined when file is missing (ENOENT)', async () => {
    const err = Object.assign(new Error('not found'), { code: 'ENOENT' })
    mocks.fileByteSize.mockRejectedValue(err)

    const text = await readProjectAgentsMdSnippet('/safe/proj')
    expect(text).toBeUndefined()
  })

  it('returns trimmed content when file is readable', async () => {
    mocks.fileByteSize.mockResolvedValue(12)
    mocks.readUtf8File.mockResolvedValue('  hello\n  ')

    const text = await readProjectAgentsMdSnippet('/safe/proj')
    expect(text).toBe('hello')
  })

  it('returns undefined when file is too large', async () => {
    mocks.fileByteSize.mockResolvedValue(600 * 1024)

    const text = await readProjectAgentsMdSnippet('/safe/proj')
    expect(text).toBeUndefined()
    expect(mocks.readUtf8File).not.toHaveBeenCalled()
  })
})
