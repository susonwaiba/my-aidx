import { useState } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { CheckIcon } from 'lucide-react'
import { useChatSessionContext } from '@/context/chat-session'
import { ChatMode } from '@/context/app'
import { MODE_OPTIONS } from '@/components/chat-ui/mode-options'

interface ModeSelectorProps {
  isLoading?: boolean
}

export default function ModeSelector({
  isLoading,
}: ModeSelectorProps) {
  const { chatSessionConfig, setChatSessionConfig } = useChatSessionContext()
  const [isOpen, setIsOpen] = useState<boolean>(false)

  // For now, mode is not locked - this can be added later if needed
  const selectedMode = chatSessionConfig.mode || ChatMode.NORMAL

  const selectedOption = MODE_OPTIONS[selectedMode]

  return (
    <Popover
      open={isOpen}
      onOpenChange={setIsOpen}
      modal={true}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          disabled={isLoading}
          className={`text-xs text-foreground/50 hover:text-foreground py-2 px-3 rounded-full h-auto gap-2 ${isOpen ? 'bg-accent/50 text-accent-foreground' : ''} cursor-pointer`}
          onClick={() => setIsOpen(!isOpen)}
        >
          <span>{selectedOption?.name || 'Select Mode'}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-84 p-0 mr-2">
        <div className="flex flex-col gap-1 p-2">
          {Object.values(MODE_OPTIONS).map((mode) => (
            <button
              key={mode.id}
              onClick={() => {
                setChatSessionConfig({
                  ...chatSessionConfig,
                  mode: mode.id,
                })
                setIsOpen(false)
              }}
              className={`w-full p-0 text-left text-sm rounded-md outline-none cursor-pointer ${
                mode.id === selectedMode
                  ? 'bg-primary/20'
                  : 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 p-2">
                <div className="flex items-center gap-2">
                  <div className="size-3">
                    {mode.id === selectedMode ? (
                      <CheckIcon className="size-3 stroke-foreground" />
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span>{mode.name}</span>
                    {mode.description ? (
                      <span className="text-[9px] text-zinc-500 dark:text-zinc-400 pl-2">
                        {mode.description}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
