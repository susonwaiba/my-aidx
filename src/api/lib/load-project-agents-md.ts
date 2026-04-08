import { join, resolve } from 'node:path'
import { assertPathInsideProject } from '@/llm/tools/local-project-path'
import { fileByteSize, readUtf8File } from '@/llm/tools/project-fs'

const AGENTS_MD_FILENAME = 'AGENTS.md'
/** Cap file size so a huge `AGENTS.md` cannot blow the context window. */
const MAX_AGENTS_MD_BYTES = 512 * 1024

/**
 * Reads `AGENTS.md` at the project root if present and within size limits.
 * Returns `undefined` when missing, empty, too large, or unreadable.
 */
export async function readProjectAgentsMdSnippet(
  projectPath: string
): Promise<string | undefined> {
  const filePath = resolve(join(projectPath, AGENTS_MD_FILENAME))
  assertPathInsideProject(projectPath, filePath)

  try {
    const size = await fileByteSize(filePath)
    if (size > MAX_AGENTS_MD_BYTES) {
      console.warn(
        '[readProjectAgentsMdSnippet] AGENTS.md exceeds size limit, skipping'
      )
      return undefined
    }
    const text = await readUtf8File(filePath)
    const trimmed = text.trim()
    return trimmed === '' ? undefined : trimmed
  } catch (error: unknown) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as NodeJS.ErrnoException).code)
        : undefined
    if (code === 'ENOENT') {
      return undefined
    }
    console.error('[readProjectAgentsMdSnippet]', error)
    return undefined
  }
}
