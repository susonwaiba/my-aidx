import { prisma } from '@/api/lib/prisma'
import { isHarnessSessionAuto } from '@/lib/code-harness-session'

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * The model name a harness CLI expects for a synced harness model row.
 * OpenCode sync splits `provider/model` at the first slash, so it is joined back here;
 * Codex and Cursor store the CLI slug as `code`.
 */
export function harnessCliModelName(
  harness: string,
  model: { code: string; provider: string | null }
): string {
  if (harness === 'opencode' && model.provider) {
    return `${model.provider}/${model.code}`
  }
  return model.code
}

/**
 * Resolve the harness model chosen in the UI (`config.codeHarnessModel`, a Model row id)
 * to the name passed to the CLI. Returns undefined for "auto", and for a model that
 * belongs to another harness or no longer exists, so the CLI uses its own default.
 * A value that is not a row id (an older config holding the CLI name) is passed through.
 */
export async function resolveHarnessCliModel(
  harness: string,
  selected: string | undefined
): Promise<string | undefined> {
  if (isHarnessSessionAuto(selected)) {
    return undefined
  }
  const value = selected!.trim()
  if (!UUID_RE.test(value)) {
    return value
  }
  const model = await prisma.model.findFirst({
    where: { id: value, deletedAt: null },
    select: { code: true, provider: true, harness: true },
  })
  if (!model) {
    console.warn(
      `[CODE HARNESS] Model ${value} not found; using the ${harness} default`
    )
    return undefined
  }
  if (model.harness !== harness) {
    console.warn(
      `[CODE HARNESS] Model ${value} belongs to ${model.harness ?? 'no harness'}, not ${harness}; using the ${harness} default`
    )
    return undefined
  }
  return harnessCliModelName(harness, model)
}
