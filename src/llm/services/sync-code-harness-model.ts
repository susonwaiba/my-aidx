import { prisma } from '@/api/lib/prisma'
import { exec } from 'node:child_process'
import { promisify } from 'node:util'
import {
  fetchModelsDevCatalog,
  type ModelsDevCatalog,
} from '@/llm/services/model-detection'

const execAsync = promisify(exec)

/** A model as the harness CLI names it, ready to store. */
export interface HarnessModelEntry {
  code: string
  provider: string
  label: string
}

function deriveLabel(code: string): string {
  return code
    .replace(/[/_]/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function stringArray(v: unknown): string[] {
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === 'string')
    : []
}

/** Run a harness CLI without blocking the server. Codex prints ~750 KB of JSON. */
async function runCli(command: string): Promise<string> {
  const { stdout } = await execAsync(command, {
    encoding: 'utf-8',
    timeout: 30_000,
    maxBuffer: 16 * 1024 * 1024,
  })
  return stdout
}

// ---------------------------------------------------------------------------
// Parsers (pure, tested)
// ---------------------------------------------------------------------------

/** `opencode models`: one `provider/model` per line. */
export function parseOpencodeModels(output: string): HarnessModelEntry[] {
  const entries: HarnessModelEntry[] = []
  for (const raw of output.split('\n')) {
    const line = raw.trim()
    const slashIdx = line.indexOf('/')
    if (slashIdx <= 0 || /\s/.test(line)) continue
    const code = line.slice(slashIdx + 1)
    entries.push({
      code,
      provider: line.slice(0, slashIdx),
      label: deriveLabel(code),
    })
  }
  return entries
}

/** `codex debug models`: JSON `{ models: [{ slug, display_name, visibility }] }`. */
export function parseCodexModels(output: string): HarnessModelEntry[] {
  const data: unknown = JSON.parse(output)
  if (!isRecord(data) || !Array.isArray(data.models)) {
    throw new Error('Unexpected codex models output format')
  }
  const entries: HarnessModelEntry[] = []
  for (const model of data.models) {
    if (!isRecord(model) || typeof model.slug !== 'string') continue
    // Codex hides internal models from its own picker (`visibility: "hide"`).
    if (model.visibility === 'hide') continue
    const label =
      typeof model.display_name === 'string' && model.display_name
        ? model.display_name
        : deriveLabel(model.slug)
    entries.push({ code: model.slug, provider: 'codex', label })
  }
  return entries
}

/** `agent models`: `code - Label (note)` lines under an "Available models" header. */
export function parseCursorAgentModels(output: string): HarnessModelEntry[] {
  const SEP = ' - '
  const entries: HarnessModelEntry[] = []
  for (const raw of output.split('\n')) {
    const line = raw.trim()
    if (!line || line === 'Available models' || line.startsWith('Tip:')) {
      continue
    }
    const sepIdx = line.indexOf(SEP)
    if (sepIdx === -1) continue
    const code = line.slice(0, sepIdx).trim()
    const label = line
      .slice(sepIdx + SEP.length)
      .trim()
      .replace(/\s*\([^)]*\)\s*$/, '')
      .trim()
    entries.push({
      code,
      provider: 'cursor_agent',
      label: label || deriveLabel(code),
    })
  }
  return entries
}

/**
 * Claude Code has no command that lists models. `--model` takes an alias for the latest
 * model of a family (see `claude --help`) or a full model name.
 */
const CLAUDE_ALIASES: HarnessModelEntry[] = [
  { code: 'fable', provider: 'claude', label: 'Fable (latest)' },
  { code: 'opus', provider: 'claude', label: 'Opus (latest)' },
  { code: 'sonnet', provider: 'claude', label: 'Sonnet (latest)' },
  { code: 'haiku', provider: 'claude', label: 'Haiku (latest)' },
]

/** Current (not deprecated) entries of one models.dev provider, filtered by `keep`. */
function modelsDevEntries(
  catalog: ModelsDevCatalog,
  providerId: string,
  harness: string,
  keep: (id: string, entry: Record<string, unknown>) => boolean
): HarnessModelEntry[] {
  const entries: HarnessModelEntry[] = []
  for (const [id, entry] of Object.entries(catalog[providerId] ?? {})) {
    if (!isRecord(entry) || entry.status === 'deprecated') continue
    if (!keep(id, entry)) continue
    const label =
      typeof entry.name === 'string' && entry.name
        ? entry.name
        : deriveLabel(id)
    entries.push({ code: id, provider: harness, label })
  }
  return entries
}

/** Claude aliases, then full model names from models.dev (dated snapshots left out). */
export function claudeModelsFromCatalog(
  catalog: ModelsDevCatalog | null
): HarnessModelEntry[] {
  const full = catalog
    ? modelsDevEntries(
        catalog,
        'anthropic',
        'claude',
        (id) => id.startsWith('claude-') && !/-\d{8}$/.test(id)
      )
    : []
  return [...CLAUDE_ALIASES, ...full]
}

/**
 * Gemini CLI has no command that lists models; it takes Google model ids. Keep Gemini chat
 * models from models.dev: no image, speech, live, or embedding models.
 */
export function geminiModelsFromCatalog(
  catalog: ModelsDevCatalog
): HarnessModelEntry[] {
  return modelsDevEntries(catalog, 'google', 'gemini', (id, entry) => {
    if (!id.startsWith('gemini-') || entry.type != null) return false
    const output = isRecord(entry.modalities)
      ? stringArray(entry.modalities.output)
      : []
    return output.length === 1 && output[0] === 'text'
  })
}

// ---------------------------------------------------------------------------
// Sync
// ---------------------------------------------------------------------------

async function listHarnessModels(
  harnessName: string
): Promise<HarnessModelEntry[]> {
  switch (harnessName) {
    case 'opencode':
      return parseOpencodeModels(await runCli('opencode models'))
    case 'codex':
      return parseCodexModels(await runCli('codex debug models'))
    case 'cursor_agent': {
      const output = await runCli('agent models')
      const entries = parseCursorAgentModels(output)
      if (entries.length === 0) {
        // e.g. "No models available for this account."
        const message = output.trim().split('\n')[0] || 'no output'
        throw new Error(`Cursor agent listed no models: ${message}`)
      }
      return entries
    }
    case 'claude':
      return claudeModelsFromCatalog(await fetchModelsDevCatalog())
    case 'gemini': {
      const catalog = await fetchModelsDevCatalog()
      if (!catalog) {
        throw new Error(
          'Gemini models come from models.dev, which could not be reached'
        )
      }
      return geminiModelsFromCatalog(catalog)
    }
    default:
      throw new Error(`Harness "${harnessName}" sync not implemented yet`)
  }
}

/**
 * Store the models a harness offers. Models it no longer offers are soft-deleted, so they
 * drop out of the picker; a model that comes back is restored.
 */
export async function syncCodeHarnessModels(
  harnessName: string
): Promise<number> {
  const entries = await listHarnessModels(harnessName)
  if (entries.length === 0) {
    throw new Error(`No models found for ${harnessName}`)
  }

  const now = new Date()
  const keptIds: string[] = []
  for (const { code, provider, label } of entries) {
    const row = await prisma.model.upsert({
      where: {
        code_provider_harness: { code, provider, harness: harnessName },
      },
      update: { label, deletedAt: null, updatedAt: now },
      create: {
        code,
        provider,
        label,
        harness: harnessName,
        createdAt: now,
        updatedAt: now,
      },
      select: { id: true },
    })
    keptIds.push(row.id)
  }

  await prisma.model.updateMany({
    where: {
      harness: harnessName,
      deletedAt: null,
      id: { notIn: keptIds },
    },
    data: { deletedAt: now },
  })

  return entries.length
}
