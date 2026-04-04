import { LLM_CONFIGS } from '@/lib/llmConfig'

export function isRegisteredLlmModel(model: string): boolean {
  return Object.prototype.hasOwnProperty.call(LLM_CONFIGS, model)
}
