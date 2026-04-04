import type { LlmHiLikeResponse } from '@/llm/tools/claude-code-stream-json'

/**
 * Prefer model name from harness stream (`response_metadata.model`), then explicit
 * harness CLI model from config, then the chat’s selected `model`.
 */
export function resolveHarnessMessageModel(
  llmResponse: LlmHiLikeResponse | undefined,
  config: Record<string, unknown> | undefined,
  fallbackModel: string
): string {
  const fromMeta = llmResponse?.response_metadata?.model
  if (typeof fromMeta === 'string' && fromMeta.trim().length > 0) {
    return fromMeta.trim()
  }
  const fromConfig = config?.codeHarnessModel
  if (
    typeof fromConfig === 'string' &&
    fromConfig.trim().length > 0 &&
    fromConfig !== 'auto'
  ) {
    return fromConfig.trim()
  }
  return fallbackModel
}
