import { useState } from 'react'
import { LLM_CONFIGS, LLM_DEFAULT_MODEL, LLMConfigTool } from '@/lib/llmConfig'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BrainIcon, CheckIcon, Settings2Icon, XIcon } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import { useChatSessionContext } from '@/context/chat-session'
import { useIsMobile } from '@/hooks/use-mobile'
import CodeHarnessSelector from '@/components/chat-ui/code-harness-selector'
import ModeSelector from '@/components/chat-ui/mode-selector'

interface ChatSessionConfigProps {
  isLoading?: boolean
}

export default function ChatSessionConfig({
  isLoading,
}: ChatSessionConfigProps) {
  const isMobile = useIsMobile()
  const { chatSessionConfig, setChatSessionConfig } = useChatSessionContext()
  const [isOpen, setIsOpen] = useState<boolean>(false)
  const [toolSearchQuery, setToolSearchQuery] = useState('')

  const modelId = chatSessionConfig.selectedModel || LLM_DEFAULT_MODEL
  const modelTools = LLM_CONFIGS[modelId]?.tools ?? {}

  // Filter tools based on search query
  const filteredTools: LLMConfigTool[] = Object.values(modelTools).filter(
    (tool) => tool.name.toLowerCase().includes(toolSearchQuery.toLowerCase())
  )

  // Get enabled tools from session config
  const enabledTools = chatSessionConfig.allowedTools || []

  if (Object.keys(modelTools).length === 0) {
    return null
  }

  return (
    <div className="flex items-center gap-2">
      <Popover open={isOpen} onOpenChange={setIsOpen} modal={true}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            disabled={isLoading}
            className={`text-foreground/50 hover:text-foreground px-2.5 rounded-full ${isOpen ? 'bg-accent/50 text-accent-foreground' : ''} cursor-pointer`}
            onClick={() => setIsOpen((prev: boolean) => !prev)}
          >
            <div className="flex items-center gap-2">
              <div className="py-2">
                <Settings2Icon className="size-4" />
              </div>
            </div>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-84 p-0 mr-2">
          <div className="">
            <div className="p-2 border-b border-border">
              {Object.keys(LLM_CONFIGS)?.length > 6 && !isMobile ? (
                <div className="relative mb-2">
                  <Input
                    type="text"
                    value={toolSearchQuery}
                    onChange={(e) => setToolSearchQuery(e.target.value)}
                    placeholder="Search options..."
                    autoFocus={false}
                  />
                  {toolSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setToolSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                      title="Clear search"
                    >
                      <XIcon className="text-muted-foreground w-4 h-4 cursor-pointer" />
                    </button>
                  )}
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <div>
                  <label className="flex items-center gap-2">
                    <span className="text-sm">Enable tools</span>
                    <Switch
                      size="sm"
                      checked={chatSessionConfig.enableTools ?? false}
                      onCheckedChange={(checked) => {
                        setChatSessionConfig({
                          ...chatSessionConfig,
                          enableTools: checked,
                          allowedTools: checked
                            ? filteredTools.map((tool) => tool.id)
                            : [],
                        })
                      }}
                    />
                  </label>
                </div>
                <div className="text-xs text-foreground/50 pt-1">
                  {enabledTools.length} tools enabled
                </div>
              </div>
            </div>
            <div
              className="overflow-y-auto flex flex-col gap-1 p-2"
              style={{ maxHeight: 'calc(80vh - 80px)' }}
            >
              {filteredTools.length === 0 ? (
                <div className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">
                  No tool found
                </div>
              ) : (
                filteredTools.map((tool) => (
                  <label
                    key={tool.id}
                    className={`w-full p-0 text-left text-sm rounded-md group cursor-pointer hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50`}
                  >
                    <div className="flex items-start justify-between gap-2 p-2">
                      <div className="grow">
                        <span>{tool.name}</span>
                        {tool?.description ? (
                          <span className="text-xs text-zinc-500 dark:text-zinc-400 pl-2">
                            {tool.description}
                          </span>
                        ) : null}
                      </div>
                      <div>
                        <Switch
                          checked={enabledTools.includes(tool.id)}
                          onCheckedChange={(checked) => {
                            const current = chatSessionConfig.allowedTools ?? []
                            if (checked) {
                              if (current.includes(tool.id)) {
                                return
                              }
                              setChatSessionConfig({
                                ...chatSessionConfig,
                                enableTools: true,
                                allowedTools: [...current, tool.id],
                              })
                              return
                            }
                            setChatSessionConfig({
                              ...chatSessionConfig,
                              allowedTools: current.filter(
                                (t) => t !== tool.id
                              ),
                            })
                          }}
                        />
                      </div>
                    </div>
                  </label>
                ))
              )}
              <div className="flex justify-center items-center">
                <CodeHarnessSelector isLoading={isLoading} />
                <ModeSelector isLoading={isLoading} />
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>
      {chatSessionConfig?.selectedModel ? (
        <>
          {LLM_CONFIGS[chatSessionConfig.selectedModel]?.features?.thinking ? (
            <Badge
              variant={chatSessionConfig?.think ? 'secondary' : 'outline'}
              className={`py-1.5 pl-3 pr-4 flex items-center gap-1 ${chatSessionConfig?.think ? 'text-foreground/70' : 'text-foreground/50'} hover:text-foreground cursor-pointer border-border `}
              onClick={() => {
                setChatSessionConfig({
                  ...chatSessionConfig,
                  think: !chatSessionConfig?.think,
                })
              }}
              title={
                chatSessionConfig?.think
                  ? 'Disable Thinking'
                  : 'Enable Thinking'
              }
            >
              <BrainIcon className="size-4" />
              <span>Thinking</span>
            </Badge>
          ) : LLM_CONFIGS[chatSessionConfig?.selectedModel]?.features
              ?.thinkingEffortOptions ? (
            <DropdownMenu>
              <DropdownMenuTrigger className="outline-0 cursor-pointer">
                <Badge
                  variant={'outline'}
                  className="py-1.5 pl-2 pr-3 flex items-center gap-1.5 text-foreground/50 hover:text-foreground"
                >
                  <BrainIcon className="size-4" />
                  <span>
                    {(() => {
                      const item = LLM_CONFIGS[
                        chatSessionConfig?.selectedModel
                      ].features?.thinkingEffortOptions?.find(
                        (val) => val.key === chatSessionConfig?.thinkingEffort
                      )
                      return item?.label
                    })()}
                  </span>
                </Badge>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-40" align="start">
                {LLM_CONFIGS[
                  chatSessionConfig?.selectedModel
                ].features?.thinkingEffortOptions?.map((val, index) => (
                  <DropdownMenuItem
                    key={index}
                    className={
                      val.key === chatSessionConfig?.thinkingEffort
                        ? `bg-primary/20`
                        : ``
                    }
                    onClick={() => {
                      setChatSessionConfig({
                        ...chatSessionConfig,
                        thinkingEffort: val.key,
                      })
                    }}
                  >
                    <div className="size-3">
                      {val.key === chatSessionConfig?.thinkingEffort ? (
                        <CheckIcon className="size-3" />
                      ) : null}
                    </div>
                    {val.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
