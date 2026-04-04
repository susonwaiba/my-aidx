import { useMemo, useState } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { BrainIcon, CheckIcon } from 'lucide-react'
import {
  useChatSessionContext,
  CodeHarness,
} from '@/context/chat-session'
import { CODE_HARNESS_OPTIONS } from '@/components/chat-ui/code-harness-options'
import {
  CODE_HARNESS_SESSION_EFFORT_AUTO,
  CODE_HARNESS_THINKING_EFFORT_OPTIONS,
  harnessSupportsThinkingEffort,
  isHarnessSessionAuto,
} from '@/lib/code-harness-session'

interface CodeHarnessThinkingEffortSelectorProps {
  isLoading?: boolean
}

export default function CodeHarnessThinkingEffortSelector({
  isLoading,
}: CodeHarnessThinkingEffortSelectorProps) {
  const { chatSessionConfig, setChatSessionConfig } = useChatSessionContext()
  const [isOpen, setIsOpen] = useState<boolean>(false)

  const harness =
    (chatSessionConfig.codeHarness as CodeHarness) || CodeHarness.CLAUDE

  const supported = useMemo(
    () => harnessSupportsThinkingEffort(harness),
    [harness]
  )

  if (!supported) {
    return null
  }

  const selectedId = isHarnessSessionAuto(
    chatSessionConfig.codeHarnessThinkingEffort
  )
    ? CODE_HARNESS_SESSION_EFFORT_AUTO
    : (chatSessionConfig.codeHarnessThinkingEffort ??
      CODE_HARNESS_SESSION_EFFORT_AUTO)

  const triggerLabel =
    selectedId === CODE_HARNESS_SESSION_EFFORT_AUTO
      ? 'Auto'
      : (CODE_HARNESS_THINKING_EFFORT_OPTIONS.find((o) => o.id === selectedId)
          ?.label ?? selectedId)

  const hint =
    harness === CodeHarness.CLAUDE
      ? 'Claude: --effort'
      : harness === CodeHarness.CODEX
        ? 'Codex: -c model_reasoning_effort=…'
        : 'OpenCode: --variant'

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen} modal={true}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          disabled={isLoading}
          className={`text-xs text-foreground/50 hover:text-foreground py-2 px-3 rounded-full h-auto gap-1.5 ${isOpen ? 'bg-accent/50 text-accent-foreground' : ''} cursor-pointer`}
          onClick={() => setIsOpen((prev: boolean) => !prev)}
          title={`Thinking effort (${CODE_HARNESS_OPTIONS[harness]?.name ?? harness})`}
        >
          <BrainIcon className="size-3.5 shrink-0 opacity-70" />
          <span className="truncate">{triggerLabel}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0 mr-2">
        <div className="border-b border-border px-3 py-2 text-xs text-muted-foreground">
          Thinking effort — {hint}. Auto omits flags (harness default).
        </div>
        <div className="flex flex-col gap-1 p-2">
          <button
            type="button"
            onClick={() => {
              setChatSessionConfig({
                ...chatSessionConfig,
                codeHarnessThinkingEffort: undefined,
              })
              setIsOpen(false)
            }}
            className={`w-full rounded-md p-0 text-left text-sm outline-none cursor-pointer ${
              selectedId === CODE_HARNESS_SESSION_EFFORT_AUTO
                ? 'bg-primary/20'
                : 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50'
            }`}
          >
            <div className="flex items-center gap-2 p-2">
              <div className="size-3">
                {selectedId === CODE_HARNESS_SESSION_EFFORT_AUTO ? (
                  <CheckIcon className="size-3 stroke-foreground" />
                ) : null}
              </div>
              <div>
                <span className="font-medium">Auto</span>
                <p className="text-[10px] text-muted-foreground">
                  No effort / reasoning override
                </p>
              </div>
            </div>
          </button>
          {CODE_HARNESS_THINKING_EFFORT_OPTIONS.map((opt) => (
            <button
              type="button"
              key={opt.id}
              onClick={() => {
                setChatSessionConfig({
                  ...chatSessionConfig,
                  codeHarnessThinkingEffort: opt.id,
                })
                setIsOpen(false)
              }}
              className={`w-full rounded-md p-0 text-left text-sm outline-none cursor-pointer ${
                opt.id === selectedId
                  ? 'bg-primary/20'
                  : 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50'
              }`}
            >
              <div className="flex items-center gap-2 p-2">
                <div className="size-3">
                  {opt.id === selectedId ? (
                    <CheckIcon className="size-3 stroke-foreground" />
                  ) : null}
                </div>
                <span>{opt.label}</span>
              </div>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
