import type { AvailableModel } from '@/server/websocket/websocket-types'

/** Feature flags an admin can toggle per provider model (stored in Model.features). */
export const CONFIGURABLE_MODEL_FEATURES = [
  'text',
  'tool',
  'vision',
  'thinking',
  'optional_thinking',
  'thinking_effort',
  'embeeding',
] as const

export type ConfigurableModelFeature = (typeof CONFIGURABLE_MODEL_FEATURES)[number]

export const MODEL_FEATURE_LABELS: Record<ConfigurableModelFeature, string> = {
  text: 'Text',
  tool: 'Tools',
  vision: 'Vision',
  thinking: 'Thinking',
  optional_thinking: 'Optional thinking',
  thinking_effort: 'Thinking effort',
  embeeding: 'Embedding',
}

export function isConfigurableModelFeature(
  value: string
): value is ConfigurableModelFeature {
  return (CONFIGURABLE_MODEL_FEATURES as readonly string[]).includes(value)
}

export interface ModelFeatures {
  thinking?: boolean
  thinkingEffortOptions?: { key: string; label: string }[]
  optionalThinking?: boolean
  tools?: boolean
  vision?: boolean
}

export function toModelFeatures(features: string[]): ModelFeatures {
  return {
    thinking: features.includes('thinking'),
    thinkingEffortOptions: features.includes('thinking_effort')
      ? [
          { key: '', label: 'Default' },
          { key: 'none', label: 'None' },
          { key: 'minimal', label: 'Minimal' },
          { key: 'low', label: 'Low' },
          { key: 'medium', label: 'Medium' },
          { key: 'high', label: 'High' },
          { key: 'xhigh', label: 'Extra High' },
        ]
      : undefined,
    optionalThinking: features.includes('optional_thinking'),
    tools: features.includes('tool'),
    vision: features.includes('vision'),
  }
}

export interface DisplayModel {
  id: string
  code: string
  name: string
  description?: string | null
  provider: string | null
  features: ModelFeatures
}

export function toDisplayModel(model: AvailableModel): DisplayModel {
  return {
    id: model.id,
    code: model.code,
    name: model.label,
    description: model.description,
    provider: model.provider,
    features: toModelFeatures(model.features),
  }
}
