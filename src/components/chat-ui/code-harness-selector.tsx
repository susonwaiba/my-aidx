import { useState } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { CheckIcon } from 'lucide-react'
import { useChatSessionContext, CodeHarness } from '@/context/chat-session'

export const CODE_HARNESS_OPTIONS: Record<
  CodeHarness,
  { id: CodeHarness; name: string; description?: string }
> = {
  [CodeHarness.CLAUDE]: {
    id: CodeHarness.CLAUDE,
    name: 'Claude',
    description: 'Anthropic Claude for coding',
  },
  [CodeHarness.CODEX]: {
    id: CodeHarness.CODEX,
    name: 'Codex',
    description: 'OpenAI Codex for coding',
  },
  [CodeHarness.GEMINI]: {
    id: CodeHarness.GEMINI,
    name: 'Gemini',
    description: 'Google Gemini for coding',
  },
  [CodeHarness.OPENCODE]: {
    id: CodeHarness.OPENCODE,
    name: 'OpenCode',
    description: 'OpenCode for coding',
  },
}

interface CodeHarnessSelectorProps {
  isLoading?: boolean
}

export default function CodeHarnessSelector({
  isLoading,
}: CodeHarnessSelectorProps) {
  const { chatSessionConfig, setChatSessionConfig } = useChatSessionContext()
  const [isOpen, setIsOpen] = useState<boolean>(false)

  const selectedHarness =
    (chatSessionConfig.codeHarness as CodeHarness) || CodeHarness.CLAUDE

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen} modal={true}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          disabled={isLoading}
          className={`text-xs text-foreground/50 hover:text-foreground py-2 px-3 rounded-full h-auto ${isOpen ? 'bg-accent/50 text-accent-foreground' : ''} cursor-pointer`}
          onClick={() => setIsOpen((prev: boolean) => !prev)}
        >
          {CODE_HARNESS_OPTIONS[selectedHarness]?.name || 'Select Harness'}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0 mr-2">
        <div className="flex flex-col gap-1 p-2">
          {Object.values(CODE_HARNESS_OPTIONS).map((harness) => (
            <button
              key={harness.id}
              onClick={() => {
                setChatSessionConfig({
                  ...chatSessionConfig,
                  codeHarness: harness.id,
                })
                setIsOpen(false)
              }}
              className={`w-full p-0 text-left text-sm rounded-md outline-none cursor-pointer ${
                harness.id === selectedHarness
                  ? 'bg-primary/20'
                  : 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 p-2">
                <div className="flex items-center gap-2">
                  <div className="size-3">
                    {harness.id === selectedHarness ? (
                      <CheckIcon className="size-3 stroke-foreground" />
                    ) : null}
                  </div>
                  <div>
                    <span>{harness.name}</span>
                    {harness.description ? (
                      <span className="text-[9px] text-zinc-500 dark:text-zinc-400 pl-2">
                        {harness.description}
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
