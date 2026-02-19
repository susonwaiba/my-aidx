export const LLM_DEFAULT_MODEL = 'ministral-3:14b'

export enum LLMProvider {
  OPENAI = 'openai',
  ANTHROPIC = 'anthropic',
  OLLAMA = 'ollama',
  OPENAI_OLLAMA = 'openai:ollama',
}

export type LLMConfigTool = {
  id: string
  code: string
  name: string
  description?: string
}

export type LLMConfigMode = {
  id: string
  code: string
  name: string
  description?: string
  tools?: Record<string, LLMConfigTool>
}

export type LLMConfigFeatures = {
  thinking?: boolean
  thinkingEffort?: string[]
  optionalThinking?: boolean
  tools?: boolean
  modes?: boolean
}

export type LLMConfig = {
  id: string
  code: string
  name: string
  description?: string
  provider: LLMProvider
  features?: LLMConfigFeatures
  systemRole?: string
  modes?: Record<string, LLMConfigMode>
  tools?: Record<string, LLMConfigTool>
}

export const BASIC_LLM_TOOLS: Record<string, LLMConfigTool> = {
  search: {
    id: 'search',
    code: 'search',
    name: 'Search',
    description: 'Include web information',
  },
  get_current_weather: {
    id: 'get_current_weather',
    code: 'get_current_weather',
    name: 'Current weather',
    description: 'Use this tool to get current weather',
  },
  devtools: {
    id: 'devtools',
    code: 'devtools',
    name: 'Dev tools',
    description: 'Use software development tools',
  },
  terminal: {
    id: 'terminal',
    code: 'terminal',
    name: 'Terminal',
    description: 'Use this tool to run terminal commands',
  },
  test_runner: {
    id: 'test_runner',
    code: 'test_runner',
    name: 'Test runner',
    description: 'Use this tool to run test files',
  },
  lint_fixer: {
    id: 'lint_fixer',
    code: 'lint_fixer',
    name: 'Lint fixer',
    description: 'Use this tool to run lint fixer',
  },
  build_project: {
    id: 'build_project',
    code: 'build_project',
    name: 'Build project',
    description: 'Use this tool to build project',
  },
}

export const BASIC_LLM_MODES: Record<string, LLMConfigMode> = {
  default: {
    id: 'default',
    code: 'default',
    name: 'Default',
    description: 'For general purpose use',
    tools: BASIC_LLM_TOOLS,
  },
  dev: {
    id: 'dev',
    code: 'dev',
    name: 'Dev',
    description: 'For software development',
    tools: BASIC_LLM_TOOLS,
  },
}

export const LLM_CONFIGS: Record<string, LLMConfig> = {
  'ministral-3:14b': {
    id: 'ministral-3:14b',
    code: 'ministral-3:14b',
    name: 'Ministral 3 14b',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      // thinking: true,
      modes: true,
      tools: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'qwen3:latest': {
    id: 'qwen3:latest',
    code: 'qwen3:latest',
    name: 'Qwen 3',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      thinking: true,
      modes: true,
      tools: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'qwen3:14b': {
    id: 'qwen3:14b',
    code: 'qwen3:14b',
    name: 'Qwen 3 - 14b',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      thinking: true,
      modes: true,
      tools: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'cogito:latest': {
    id: 'cogito:latest',
    code: 'cogito:latest',
    name: 'Cogito',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      optionalThinking: true,
      tools: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'granite3.3': {
    id: 'granite3.3',
    code: 'granite3.3',
    name: 'Granite 3.3',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      optionalThinking: true,
      tools: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'mistral:latest': {
    id: 'mistral:latest',
    code: 'mistral:latest',
    name: 'Mistral',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      tools: true,
      modes: true,
    },
    tools: BASIC_LLM_TOOLS,
  },
  'mistral:7b-instruct': {
    id: 'mistral:7b-instruct',
    code: 'mistral:7b-instruct',
    name: 'Mistral 7b - instruct',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      tools: true,
      modes: true,
    },
    tools: BASIC_LLM_TOOLS,
  },
  'llama3.1:latest': {
    id: 'llama3.1:latest',
    code: 'llama3.1:latest',
    name: 'Llama 3.1',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      tools: true,
      modes: true,
    },
    tools: BASIC_LLM_TOOLS,
  },
  'llama3.2:latest': {
    id: 'llama3.2:latest',
    code: 'llama3.2:latest',
    name: 'Llama 3.2',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      tools: true,
      modes: true,
    },
    tools: BASIC_LLM_TOOLS,
  },
  'llama3.2-vision:latest': {
    id: 'llama3.2-vision:latest',
    code: 'llama3.2-vision:latest',
    name: 'Llama 3.2 vision',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
  },
  'gemma3:12b': {
    id: 'gemma3:12b',
    code: 'gemma3:12b',
    name: 'Gemma 3 - 12b',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
  },
  'phi4:latest': {
    id: 'phi4:latest',
    code: 'phi4:latest',
    name: 'Phi 4',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
  },
  'phi4-mini:latest': {
    id: 'phi4-mini:latest',
    code: 'phi4-mini:latest',
    name: 'Phi 4 mini',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      tools: true,
      modes: true,
    },
    tools: BASIC_LLM_TOOLS,
  },
  'deepcoder:latest': {
    id: 'deepcoder:latest',
    code: 'deepcoder:latest',
    name: 'Deepcoder - 14b',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
  },
  'deepseek-r1:latest': {
    id: 'deepseek-r1:latest',
    code: 'deepseek-r1:latest',
    name: 'Deepseek R1 - 8b',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      thinking: true,
    },
  },
  'deepseek-r1:14b': {
    id: 'deepseek-r1:14b',
    code: 'deepseek-r1:14b',
    name: 'Deepseek R1 - 14b',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
    features: {
      thinking: true,
    },
  },
  'opencoder:latest': {
    id: 'opencoder:latest',
    code: 'opencoder:latest',
    name: 'Opencoder',
    description: 'Ollama',
    provider: LLMProvider.OPENAI_OLLAMA,
  },
  'claude-sonnet-4-5': {
    id: 'claude-sonnet-4-5',
    code: 'claude-sonnet-4-5',
    name: 'Claude sonnet 4.5',
    description: 'Anthropic',
    provider: LLMProvider.ANTHROPIC,
    features: {
      optionalThinking: true,
      tools: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'claude-3-7-sonnet-20250219': {
    id: 'claude-3-7-sonnet-20250219',
    code: 'claude-3-7-sonnet-20250219',
    name: 'Claude 3.7 sonnet',
    description: 'Anthropic',
    provider: LLMProvider.ANTHROPIC,
    features: {
      optionalThinking: true,
      tools: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
}

export const LLM_QUICK_STARTER_PROMPTS: string[] = [
  'How do you prevent unnecessary re-renders?',
  'What are React Server Components (RSCs)?',
  'How do you handle async data in useEffect?',
]
