export enum LLMProvider {
  OPENAI = 'openai',
  ANTHROPIC = 'anthropic',
  OLLAMA = 'ollama',
  NVIDIA = 'nvidia',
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
  thinkingEffortOptions?: { key: string; label: string }[]
  optionalThinking?: boolean
  tools?: boolean
  vision?: boolean
  modes?: boolean
}

export type LLMConfig = {
  id: string
  code: string
  name: string
  description?: string
  provider: LLMProvider
  features?: LLMConfigFeatures
  options?: Record<string, any>
  hardOptions?: Record<string, any>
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
  'qwen3.5:9b': {
    id: 'qwen3.5:9b',
    code: 'qwen3.5:9b',
    name: 'Qwen 3.5 - 9b',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
    features: {
      thinking: true,
      tools: true,
      vision: true,
      modes: true,
    },
    hardOptions: {
      numCtx: 32000,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'qwen3:latest': {
    id: 'qwen3:latest',
    code: 'qwen3:latest',
    name: 'Qwen 3 - 8b',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
    features: {
      thinking: true,
      tools: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'qwen3:14b': {
    id: 'qwen3:14b',
    code: 'qwen3:14b',
    name: 'Qwen 3 - 14b',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
    features: {
      thinking: true,
      tools: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'ministral-3:14b': {
    id: 'ministral-3:14b',
    code: 'ministral-3:14b',
    name: 'Ministral 3 - 14b',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
    features: {
      // thinking: true,
      tools: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'ministral-3:latest': {
    id: 'ministral-3:latest',
    code: 'ministral-3:latest',
    name: 'Ministral 3 - 8b',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
    features: {
      tools: true,
      vision: true,
      modes: true,
    },
    tools: BASIC_LLM_TOOLS,
  },
  'rnj-1:latest': {
    id: 'rnj-1:latest',
    code: 'rnj-1:latest',
    name: 'Rnj-1 - 8b',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
    features: {
      // thinking: true,
      tools: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'deepseek-r1:8b': {
    id: 'deepseek-r1:8b',
    code: 'deepseek-r1:8b',
    name: 'Deepseek R1 - 8b',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
    features: {
      thinking: true,
    },
  },
  'deepseek-r1:14b': {
    id: 'deepseek-r1:14b',
    code: 'deepseek-r1:14b',
    name: 'Deepseek R1 - 14b',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
    features: {
      thinking: true,
    },
  },
  'llama3.1:latest': {
    id: 'llama3.1:latest',
    code: 'llama3.1:latest',
    name: 'Llama 3.1 - 8b',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
    features: {
      tools: true,
      modes: true,
    },
    tools: BASIC_LLM_TOOLS,
  },
  'gemma3:12b': {
    id: 'gemma3:12b',
    code: 'gemma3:12b',
    name: 'Gemma 3 - 12b',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
  },
  'gemma3:270m': {
    id: 'gemma3:270m',
    code: 'gemma3:270m',
    name: 'Gemma 3 - 270m',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
  },
  'functiongemma:latest': {
    id: 'functiongemma:latest',
    code: 'functiongemma:latest',
    name: 'Function Gemma - 270m',
    description: 'Ollama',
    provider: LLMProvider.OLLAMA,
    features: {
      tools: true,
      modes: true,
    },
  },
  'claude-sonnet-4-6': {
    id: 'claude-sonnet-4-6',
    code: 'claude-sonnet-4-6',
    name: 'Claude sonnet 4.6',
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
  'claude-sonnet-4-5-20250929': {
    id: 'claude-sonnet-4-5-20250929',
    code: 'claude-sonnet-4-5-20250929',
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
  'gpt-5.2': {
    id: 'gpt-5.2',
    code: 'gpt-5.2',
    name: 'Gpt-5.2',
    description: 'OpenAI',
    provider: LLMProvider.OPENAI,
    features: {
      thinkingEffortOptions: [
        {
          key: 'none',
          label: 'None',
        },
        {
          key: 'minimal',
          label: 'Minimal',
        },
        {
          key: 'low',
          label: 'Low',
        },
        {
          key: 'medium',
          label: 'Medium',
        },
        {
          key: 'high',
          label: 'High',
        },
        {
          key: 'xhigh',
          label: 'Extra High',
        },
      ],
      tools: true,
      vision: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'gpt-5': {
    id: 'gpt-5',
    code: 'gpt-5',
    name: 'Gpt-5',
    description: 'OpenAI',
    provider: LLMProvider.OPENAI,
    features: {
      thinkingEffortOptions: [
        {
          key: 'none',
          label: 'None',
        },
        {
          key: 'minimal',
          label: 'Minimal',
        },
        {
          key: 'low',
          label: 'Low',
        },
        {
          key: 'medium',
          label: 'Medium',
        },
        {
          key: 'high',
          label: 'High',
        },
        {
          key: 'xhigh',
          label: 'Extra High',
        },
      ],
      tools: true,
      vision: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'gpt-5-mini': {
    id: 'gpt-5-mini',
    code: 'gpt-5-mini',
    name: 'Gpt-5 mini',
    description: 'OpenAI',
    provider: LLMProvider.OPENAI,
    features: {
      thinkingEffortOptions: [
        {
          key: 'none',
          label: 'None',
        },
        {
          key: 'minimal',
          label: 'Minimal',
        },
        {
          key: 'low',
          label: 'Low',
        },
        {
          key: 'medium',
          label: 'Medium',
        },
        {
          key: 'high',
          label: 'High',
        },
        {
          key: 'xhigh',
          label: 'Extra High',
        },
      ],
      tools: true,
      vision: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'gpt-5-nano': {
    id: 'gpt-5-nano',
    code: 'gpt-5-nano',
    name: 'Gpt-5 nano',
    description: 'OpenAI',
    provider: LLMProvider.OPENAI,
    features: {
      thinkingEffortOptions: [
        {
          key: 'none',
          label: 'None',
        },
        {
          key: 'minimal',
          label: 'Minimal',
        },
        {
          key: 'low',
          label: 'Low',
        },
        {
          key: 'medium',
          label: 'Medium',
        },
        {
          key: 'high',
          label: 'High',
        },
        {
          key: 'xhigh',
          label: 'Extra High',
        },
      ],
      tools: true,
      vision: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'nvidia-qwen3.5-122b-a10b': {
    id: 'nvidia-qwen3.5-122b-a10b',
    code: 'qwen/qwen3.5-122b-a10b',
    name: 'Qwen 3.5 122b',
    description: 'Nvidia free',
    provider: LLMProvider.NVIDIA,
    features: {
      thinking: true,
      tools: true,
      vision: true,
      modes: true,
    },
    hardOptions: {
      max_tokens: 16384,
      temperature: 0.6,
      top_p: 0.95,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'nvidia-minimax-m2_1': {
    id: 'nvidia-minimax-m2_1',
    code: 'minimaxai/minimax-m2.1',
    name: 'Minimax m2.1',
    description: 'Nvidia free',
    provider: LLMProvider.NVIDIA,
    features: {
      tools: true,
      // vision: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'nvidia-glm4_7': {
    id: 'nvidia-glm4_7',
    code: 'z-ai/glm4.7',
    name: 'GLM 4.7',
    description: 'Nvidia free',
    provider: LLMProvider.NVIDIA,
    features: {
      thinking: true,
      tools: true,
      // vision: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'nvidia-deepseek-v3_2': {
    id: 'nvidia-deepseek-v3_2',
    code: 'deepseek-ai/deepseek-v3.2',
    name: 'Deepseek v3.2',
    description: 'Nvidia free',
    provider: LLMProvider.NVIDIA,
    features: {
      tools: true,
      // vision: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
  'nvidia-kimi-k2-instruct': {
    id: 'nvidia-kimi-k2-instruct',
    code: 'moonshotai/kimi-k2-instruct',
    name: 'Kimi k2 instruct',
    description: 'Nvidia free',
    provider: LLMProvider.NVIDIA,
    features: {
      tools: true,
      // vision: true,
      modes: true,
    },
    modes: BASIC_LLM_MODES,
    tools: BASIC_LLM_TOOLS,
  },
}

export const LLM_DEFAULT_MODEL = Object.values(LLM_CONFIGS)[0].code

export const LLM_QUICK_STARTER_PROMPTS: string[] = [
  'How do you prevent unnecessary re-renders?',
  'What are React Server Components (RSCs)?',
  'How do you handle async data in useEffect?',
  'How many Rs are in the word "strawberry"?',
  "What's current weather is like in Kathmandu ?",
  'What is the meaning of life?',
]
