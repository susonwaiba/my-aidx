import { useMemo, useState } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BrainIcon, WrenchIcon, XIcon, EyeIcon, CheckIcon } from 'lucide-react'
import { useChatSessionContext } from '@/context/chat-session'
import { useAppContext } from '@/context/app'
import { useIsMobile } from '@/hooks/use-mobile'
import { toDisplayModel, type DisplayModel } from '@/lib/model-features'

interface ModelSelectorProps {
  isLoading?: boolean
}

export default function ModelSelector({ isLoading }: ModelSelectorProps) {
  const isMobile = useIsMobile()
  const { chatSessionConfig, setChatSessionConfig } = useChatSessionContext()
  const { availableModels, defaultModel } = useAppContext()
  const [isOpen, setIsOpen] = useState<boolean>(false)
  const [modelSearchQuery, setModelSearchQuery] = useState('')

  const selectedModelId = chatSessionConfig.selectedModel || defaultModel

  const filteredModels: DisplayModel[] = useMemo(
    () =>
      availableModels
        .filter((m) => m.harness === 'none')
        .map(toDisplayModel)
        .filter((model) =>
          model.name.toLowerCase().includes(modelSearchQuery.toLowerCase())
        ),
    [availableModels, modelSearchQuery]
  )

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen} modal={true}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          disabled={isLoading}
          className={`text-xs text-foreground/50 hover:text-foreground py-2 px-3 rounded-full h-auto ${isOpen ? 'bg-accent/50 text-accent-foreground' : ''} cursor-pointer`}
          onClick={() => setIsOpen(!isOpen)}
        >
          {availableModels.find((m) => m.id === selectedModelId)?.label ||
            'Select model'}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-84 p-0 mr-2">
        <div className="">
          <div className="p-2 border-b border-border">
            {availableModels.length > 6 && !isMobile ? (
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
            ) : (
              <div>Models</div>
            )}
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
                    setChatSessionConfig({
                      ...chatSessionConfig,
                      selectedModel: model.id,
                    })
                    setIsOpen(false)
                  }}
                  className={`w-full p-0 text-left text-sm rounded-md outline-none cursor-pointer ${
                    model.id === selectedModelId
                      ? 'bg-primary/20'
                      : 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 p-2">
                    <div className="flex items-center gap-1">
                      <div className="size-3">
                        {model.id === selectedModelId ? (
                          <CheckIcon className="size-3 stroke-foreground" />
                        ) : null}
                      </div>
                      <div>
                        <span>{model.name}</span>
                        {model?.description ? (
                          <span className="text-[9px] text-zinc-500 dark:text-zinc-400 pl-2">
                            {model.description}
                          </span>
                        ) : model?.provider ? (
                          <span className="text-[9px] text-zinc-500 dark:text-zinc-400 pl-2">
                            {model.provider}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                      {model?.features?.vision ? (
                        <div
                          className="bg-lime-500/10 rounded-full p-1"
                          title="Vision"
                        >
                          <EyeIcon className="size-3" />
                        </div>
                      ) : null}
                      {model?.features?.thinkingEffortOptions?.length ? (
                        <div
                          className="bg-pink-500/20 rounded-full p-1"
                          title="Thinking Effort"
                        >
                          <BrainIcon className="size-3" />
                        </div>
                      ) : null}
                      {model?.features?.thinking ? (
                        <div
                          className="bg-pink-500/10 rounded-full p-1"
                          title="Thinking"
                        >
                          <BrainIcon className="size-3" />
                        </div>
                      ) : null}
                      {model?.features?.optionalThinking ? (
                        <div
                          className="bg-pink-500/5 rounded-full p-1"
                          title="Optional Thinking"
                        >
                          <BrainIcon className="size-3 stroke-foreground/30" />
                        </div>
                      ) : null}
                      {model?.features?.tools ? (
                        <div
                          className="bg-yellow-500/10 rounded-full p-1"
                          title="Tools"
                        >
                          <WrenchIcon className="size-3" />
                        </div>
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
