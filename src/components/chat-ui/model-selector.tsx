import { useContext, useState } from 'react'
import { LLM_CONFIGS, LLMConfig } from '@/lib/llmConfig'
import { CHAT_STATE_ACTION } from '@/components/chat-provider/chat-provider'
import {
  ChatContext,
  ChatDispatchContext,
} from '@/components/chat-provider/chat-provider'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BrainIcon, Settings2Icon, SettingsIcon, XIcon } from 'lucide-react'

interface ModelSelectorProps {
  isLoading?: boolean
}

export default function ModelSelector({ isLoading }: ModelSelectorProps) {
  const state = useContext(ChatContext)
  const dispatch = useContext(ChatDispatchContext)
  const [isOpen, setIsOpen] = useState<boolean>(false)
  const [modelSearchQuery, setModelSearchQuery] = useState('')

  // Filter models based on search query
  const filteredModels: LLMConfig[] = Object.values(LLM_CONFIGS).filter(
    (config) =>
      config.name.toLowerCase().includes(modelSearchQuery.toLowerCase())
  )

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          disabled={isLoading}
          className={`px-3 rounded-full ${isOpen ? 'bg-accent/50 text-accent-foreground' : ''}`}
          onClick={() => setIsOpen((prev: boolean) => !prev)}
        >
          <div className="flex items-center gap-2">
            <div className="text-sm truncate max-w-[120px] md:max-w-[180px]">
              {
                LLM_CONFIGS[state.selectedModel || Object.keys(LLM_CONFIGS)[0]]
                  ?.name
              }
            </div>
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-84 p-0 mr-2">
        <div className="">
          <div className="p-2 border-b border-border">
            {Object.keys(LLM_CONFIGS)?.length > 6 ? (
              <div className="relative mb-2">
                <Input
                  type="text"
                  value={modelSearchQuery}
                  onChange={(e) => setModelSearchQuery(e.target.value)}
                  placeholder="Search models..."
                  autoFocus={false}
                />
                {modelSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setModelSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    title="Clear search"
                  >
                    <XIcon className="text-muted-foreground w-4 h-4 cursor-pointer" />
                  </button>
                )}
              </div>
            ) : null}
            <div className="text-sm">Models</div>
          </div>
          <div
            className="overflow-y-auto flex flex-col gap-1 p-2"
            style={{ maxHeight: 'calc(80vh - 80px)' }}
          >
            {filteredModels.length === 0 ? (
              <div className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">
                No model found
              </div>
            ) : (
              filteredModels.map((model) => (
                <button
                  key={model.id}
                  onClick={() => {
                    dispatch({
                      type: CHAT_STATE_ACTION.SET_SELECTED_MODEL,
                      payload: model.id,
                    })
                    if (LLM_CONFIGS[model.id]?.modes) {
                      const modes = LLM_CONFIGS[model.id]?.modes ?? {}
                      if (state.selectedMode && !modes[state.selectedMode]) {
                        dispatch({
                          type: CHAT_STATE_ACTION.SET_SELECTED_MODE,
                          payload: modes[0]?.id,
                        })
                      } else {
                        dispatch({
                          type: CHAT_STATE_ACTION.SET_SELECTED_MODE,
                          payload: undefined,
                        })
                      }
                    } else {
                      dispatch({
                        type: CHAT_STATE_ACTION.SET_SELECTED_MODE,
                        payload: undefined,
                      })
                    }
                    if (LLM_CONFIGS[model.id]?.tools) {
                      let newTools = [...state.selectedTools]
                      newTools = newTools.filter((tool) =>
                        Object.values(LLM_CONFIGS[model.id]?.tools ?? {})?.some(
                          (t) => t.id === tool
                        )
                      )
                      dispatch({
                        type: CHAT_STATE_ACTION.SET_SELECTED_TOOLS,
                        payload: newTools,
                      })
                    } else {
                      dispatch({
                        type: CHAT_STATE_ACTION.SET_SELECTED_TOOLS,
                        payload: [],
                      })
                    }
                    setIsOpen(false)
                  }}
                  className={`w-full p-0 text-left text-sm rounded-md outline-none cursor-pointer ${
                    model.id === state.selectedModel
                      ? 'bg-primary/20 text-primary'
                      : 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pl-2 pr-3 py-2">
                    <div className="flex items-center gap-1">
                      <div className="size-4">
                        {model.id === state.selectedModel ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={1.5}
                            stroke="currentColor"
                            className="size-4"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="m4.5 12.75 6 6 9-13.5"
                            />
                          </svg>
                        ) : null}
                      </div>
                      <div>
                        <span>{model.name}</span>
                        {model?.description ? (
                          <span className="text-xs text-zinc-500 dark:text-zinc-400 pl-2">
                            {model.description}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
                      {model?.features?.thinking ? (
                        <BrainIcon className="size-4 text-primary/70" />
                      ) : null}
                      {model?.features?.optionalThinking ? (
                        <BrainIcon className="size-4" />
                      ) : null}
                      {model?.features?.modes ? (
                        <SettingsIcon className="size-4" />
                      ) : null}
                      {model?.features?.tools ? (
                        <Settings2Icon className="size-4" />
                      ) : null}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
