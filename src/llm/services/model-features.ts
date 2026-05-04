export const EMBEEDING_MODEL_KEYWORDS = [
  'nomic-embed-text',
  '-embed',
  'embeeding',
]

export function isEmbeedingModel(model: string): boolean {
  for (const val of EMBEEDING_MODEL_KEYWORDS) {
    if (model.includes(val)) {
      return true
    }
  }
  return false
}

export const TOOL_MODEL_KEYWORDS = [
  'qwen3',
  'ministral-3',
  'granite4',
  'nemotron',
  'llama3',
  'llama4',
  'minimax-m',
  'glm-',
  'deepseek',
  'kimi-k',
  'gemma4',
  'claude-sonnet-',
  'gpt-',
]

export function isToolModel(model: string): boolean {
  for (const val of TOOL_MODEL_KEYWORDS) {
    if (model.includes(val)) {
      return true
    }
  }
  return false
}

export const THINKING_MODEL_KEYWORDS = [
  'qwen3',
  'minimax-m',
  'glm-',
  'deepseek',
  'kimi-k',
  'gemma4',
]

export function isThinkingModel(model: string): boolean {
  for (const val of THINKING_MODEL_KEYWORDS) {
    if (model.includes(val)) {
      return true
    }
  }
  return false
}

export const THINKING_EFFORT_MODEL_KEYWORDS = ['gpt-5']

export function isThinkingEffortModel(model: string): boolean {
  for (const val of THINKING_EFFORT_MODEL_KEYWORDS) {
    if (model.includes(val)) {
      return true
    }
  }
  return false
}

export const VISION_MODEL_KEYWORDS = [
  'qwen3.',
  'qwen2.5vl',
  'llama4',
  'llava',
  'ministral-3',
  'glm-',
  'kimi-k',
  'gemma4',
  'gpt-5',
  '-vision',
  '-ocr',
]

export function isVisionModel(model: string): boolean {
  for (const val of VISION_MODEL_KEYWORDS) {
    if (model.includes(val)) {
      return true
    }
  }
  return false
}

export interface MapModelFeaturesProps {
  model: string
  additionalFeatures?: string[]
}

export function mapModelFeatures({
  model,
  additionalFeatures,
}: MapModelFeaturesProps): string[] {
  const features: string[] = additionalFeatures ?? []
  const isEmbeeding = isEmbeedingModel(model)

  if (isEmbeeding) {
    features.push('embeeding')
  } else {
    features.push('text')
  }

  if (!isEmbeeding && isToolModel(model)) {
    features.push('tool')
  }

  if (!isEmbeeding && isVisionModel(model)) {
    features.push('vision')
  }

  if (!isEmbeeding && isThinkingModel(model)) {
    features.push('thinking')
  }

  if (!isEmbeeding && isThinkingEffortModel(model)) {
    features.push('thinking_effort')
  }

  return features
}
