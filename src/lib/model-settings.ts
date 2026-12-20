export interface ProviderCredentials {
  apiKey?: string
  bearerToken?: string
  baseUrl?: string
  orgId?: string
  apiVersion?: string
}

export interface ManualModelDefinition {
  code: string
  label?: string
  description?: string
  contextLength?: number
}

export function settingsRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return {}
}

export function stringSetting(
  settings: Record<string, unknown>,
  key: string
): string | undefined {
  const value = settings[key]
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

/**
 * Lets an admin supply a catalog for providers without a model-listing API
 * (e.g. Azure OpenAI) or for fully custom OpenAI-compatible endpoints.
 */
export function manualModels(
  settings: Record<string, unknown>
): ManualModelDefinition[] {
  const value = settings.models
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((entry): ManualModelDefinition[] => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return []
    }
    const record = entry as Record<string, unknown>
    if (typeof record.code !== 'string' || record.code.length === 0) {
      return []
    }
    return [
      {
        code: record.code,
        label: typeof record.label === 'string' ? record.label : undefined,
        description:
          typeof record.description === 'string' ? record.description : undefined,
        contextLength:
          typeof record.contextLength === 'number' &&
          Number.isFinite(record.contextLength)
            ? record.contextLength
            : undefined,
      },
    ]
  })
}
