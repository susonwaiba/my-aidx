import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useChatSessionContext } from '@/context/chat-session'
import { useAppContext } from '@/context/app'
import { toModelFeatures } from '@/lib/model-features'
import { BrainIcon, CheckIcon } from 'lucide-react'

export function ThinkingSelector() {
  const { chatSessionConfig, setChatSessionConfig } = useChatSessionContext()
  const { availableModels } = useAppContext()

  const selectedModel = chatSessionConfig?.selectedModel
    ? availableModels.find((m) => m.id === chatSessionConfig.selectedModel)
    : null

  const features = selectedModel
    ? toModelFeatures(selectedModel.features)
    : undefined

  return (
    <>
      {chatSessionConfig?.selectedModel ? (
        <>
          {features?.thinking ? (
            <Badge
              variant={chatSessionConfig?.think ? 'secondary' : 'outline'}
              className={`py-3 pl-3 pr-4 flex items-center gap-1 ${chatSessionConfig?.think ? 'text-foreground/70' : 'text-foreground/50'} hover:text-foreground cursor-pointer border-border `}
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
          ) : features?.thinkingEffortOptions ? (
            <DropdownMenu>
              <DropdownMenuTrigger className="outline-0 cursor-pointer">
                <Badge
                  variant={'outline'}
                  className="py-3 pl-3 pr-4 flex items-center gap-1.5 text-foreground/50 hover:text-foreground"
                >
                  <BrainIcon className="size-4" />
                  <span>
                    {(() => {
                      const item = features?.thinkingEffortOptions?.find(
                        (val) => val.key === chatSessionConfig?.thinkingEffort
                      )
                      return item?.label ?? 'Default'
                    })()}
                  </span>
                </Badge>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-40" align="start">
                {features?.thinkingEffortOptions?.map((val, index) => (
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
    </>
  )
}
