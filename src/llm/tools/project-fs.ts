import { glob as fsGlob } from 'node:fs/promises'
import { readFile, stat } from 'node:fs/promises'

type BunGlobCtor = new (pattern: string) => {
  scan: (options: {
    cwd: string
    onlyFiles?: boolean
    dot?: boolean
  }) => AsyncIterableIterator<string>
}

function getBun():
  | {
      Glob?: BunGlobCtor
      file?: (path: string) => { text: () => Promise<string>; size: number }
    }
  | undefined {
  if (typeof globalThis === 'undefined') {
    return undefined
  }
  return (globalThis as unknown as {
    Bun?: {
      Glob?: BunGlobCtor
      file?: (path: string) => { text: () => Promise<string>; size: number }
    }
  }).Bun
}

function getBunGlob(): BunGlobCtor | undefined {
  return getBun()?.Glob
}

/**
 * Yields file paths relative to `cwd` (forward slashes when possible).
 */
export async function* scanFilesWithGlob(
  globPattern: string,
  cwd: string
): AsyncGenerator<string, void, undefined> {
  const BunGlob = getBunGlob()
  if (BunGlob) {
    const g = new BunGlob(globPattern)
    for await (const file of g.scan({
      cwd,
      onlyFiles: true,
      dot: true,
    })) {
      yield file.replace(/\\/g, '/')
    }
    return
  }

  for await (const file of fsGlob(globPattern, { cwd })) {
    if (typeof file === 'string') {
      yield file.replace(/\\/g, '/')
    }
  }
}

export async function readUtf8File(absolutePath: string): Promise<string> {
  const bunFile = getBun()?.file
  if (bunFile) {
    return bunFile(absolutePath).text()
  }
  return readFile(absolutePath, 'utf8')
}

export async function fileByteSize(absolutePath: string): Promise<number> {
  const bunFile = getBun()?.file
  if (bunFile) {
    return bunFile(absolutePath).size
  }
  const s = await stat(absolutePath)
  return s.size
}
