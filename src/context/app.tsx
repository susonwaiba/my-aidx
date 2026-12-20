import type { AvailableModel } from '@/shared/websocket'
import { createContext, useCallback, useContext, useState } from 'react'

const APP_CONFIG_STORAGE_KEY = `${process.env.APP_PUBLIC_APP_KEY}_app_config`

export enum CodeHarness {
  CLAUDE = 'claude',
  CODEX = 'codex',
  GEMINI = 'gemini',
  OPENCODE = 'opencode',
  CURSOR_AGENT = 'cursor_agent',
}

export enum ChatMode {
  NORMAL = 'normal',
  AGENT = 'agent',
  PLAN = 'plan',
  RESEARCH = 'research',
  ASK = 'ask',
  DEBUG = 'debug',
  TEST = 'test',
  WRITE = 'write',
}

export interface AppConfig {
  [key: string]: unknown
  selectedModel?: string
  think?: boolean
  thinkingEffort?: string
  enableTools?: boolean
  allowedTools?: string[]
  codeHarness?: CodeHarness
  codeHarnessModel?: string
  codeHarnessThinkingEffort?: string
  mode?: ChatMode
}

export interface AppContextValue {
  availableModels: AvailableModel[]
  setAvailableModels: (models: AvailableModel[]) => void
  defaultModel: string
  setDefaultModel: (model: string) => void
  appConfig: AppConfig
  setAppConfig: (config: AppConfig) => void
}

export const initialAppContextValue: AppContextValue = {
  availableModels: [],
  setAvailableModels: () => {},
  defaultModel: '',
  setDefaultModel: () => {},
  appConfig: {},
  setAppConfig: () => {},
}

export const AppContext = createContext<AppContextValue>(
  initialAppContextValue
)

export interface AppContextProviderProps {
  children?: React.ReactNode | React.ReactNode[]
}
export function AppContextProvider({ children }: AppContextProviderProps) {
  const [availableModels, setAvailableModels] = useState<AvailableModel[]>([])
  const [defaultModel, setDefaultModel] = useState<string>('')

  const [appConfig, setAppConfigState] = useState<AppConfig>(
    JSON.parse(
      localStorage.getItem(APP_CONFIG_STORAGE_KEY) ??
        JSON.stringify({} as AppConfig)
    )
  )

  const setAppConfig = useCallback((config: AppConfig) => {
    setAppConfigState(config)
    localStorage.setItem(APP_CONFIG_STORAGE_KEY, JSON.stringify(config))
  }, [])

  return (
    <AppContext.Provider
      value={{
        availableModels,
        setAvailableModels,
        defaultModel,
        setDefaultModel,
        appConfig,
        setAppConfig,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useAppContext() {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useAppContext must be used within an AppContextProvider')
  }
  return context
}