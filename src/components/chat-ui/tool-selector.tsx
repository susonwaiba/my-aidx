import { useContext, useState } from 'react'
import { LLM_CONFIGS, LLMConfigTool } from '@/lib/llmConfig'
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
import { Settings2Icon, XIcon } from 'lucide-react'
import { Switch } from '../ui/switch'

interface ToolSelectorProps {
  isLoading?: boolean
}

export default function ToolSelector({ isLoading }: ToolSelectorProps) {
  const state = useContext(ChatContext)
  const dispatch = useContext(ChatDispatchContext)
  const [isOpen, setIsOpen] = useState<boolean>(false)
  const [toolSearchQuery, setToolSearchQuery] = useState('')

  // Filter tools based on search query
  const filteredTools: LLMConfigTool[] =
    Object.values(LLM_CONFIGS[state.selectedModel || '']?.tools ?? {})?.filter(
      (tool) => tool.name.toLowerCase().includes(toolSearchQuery.toLowerCase())
    ) || []

  if (
    Object.keys(LLM_CONFIGS[state.selectedModel || '']?.tools ?? {}).length ===
    0
  ) {
    return null
  }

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
            <div className="py-2">
              <Settings2Icon className="size-4" />
            </div>
            <div className="text-sm py-2 hidden md:block">Tools</div>
            {state.selectedTools?.length !== 0 ? (
              <div className="bg-blue-100 dark:bg-blue-50/20 rounded-full px-1.5 text-xs text-center">
                {state.selectedTools?.length}
              </div>
            ) : null}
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
                  value={toolSearchQuery}
                  onChange={(e) => setToolSearchQuery(e.target.value)}
                  placeholder="Search tools..."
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
              <div className="text-sm">Available tools</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="text-xs text-blue-400 hover:text-blue-500 dark:text-blue-500 dark:hover:text-blue-400 cursor-pointer"
                  onClick={() => {
                    dispatch({
                      type: CHAT_STATE_ACTION.SET_SELECTED_TOOLS,
                      payload: filteredTools.map((tool) => tool.id),
                    })
                  }}
                >
                  All
                </button>
                <button
                  type="button"
                  className="text-xs text-blue-400 hover:text-blue-500 dark:text-blue-500 dark:hover:text-blue-400 cursor-pointer"
                  onClick={() => {
                    dispatch({
                      type: CHAT_STATE_ACTION.SET_SELECTED_TOOLS,
                      payload: [],
                    })
                  }}
                >
                  None
                </button>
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
                  className={`w-full p-0 text-left text-sm rounded-md group cursor-pointer ${
                    tool.id === state.selectedModel
                      ? 'bg-primary/20 text-primary'
                      : 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 p-2">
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
                        checked={state.selectedTools.includes(tool.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            dispatch({
                              type: CHAT_STATE_ACTION.SET_SELECTED_TOOLS,
                              payload: [...state.selectedTools, tool.id],
                            })
                          } else {
                            dispatch({
                              type: CHAT_STATE_ACTION.SET_SELECTED_TOOLS,
                              payload: state.selectedTools.filter(
                                (t) => t !== tool.id
                              ),
                            })
                          }
                        }}
                      />
                    </div>
                  </div>
                </label>
              ))
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
