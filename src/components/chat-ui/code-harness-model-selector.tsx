import { useMemo, useState } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { CheckIcon, CpuIcon } from 'lucide-react'
import {
  useChatSessionContext,
  CodeHarness,
} from '@/context/chat-session'
import { CODE_HARNESS_OPTIONS } from '@/components/chat-ui/code-harness-options'
import {
  CODE_HARNESS_SESSION_MODEL_AUTO,
  getCodeHarnessModelOptions,
  isHarnessSessionAuto,
} from '@/lib/code-harness-session'

interface CodeHarnessModelSelectorProps {
  isLoading?: boolean
}

export default function CodeHarnessModelSelector({
  isLoading,
}: CodeHarnessModelSelectorProps) {
  const { chatSessionConfig, setChatSessionConfig } = useChatSessionContext()
  const [isOpen, setIsOpen] = useState<boolean>(false)

  const harness =
    (chatSessionConfig.codeHarness as CodeHarness) || CodeHarness.CLAUDE
  const presets = useMemo(() => getCodeHarnessModelOptions(harness), [harness])

  const selectedId = isHarnessSessionAuto(chatSessionConfig.codeHarnessModel)
    ? CODE_HARNESS_SESSION_MODEL_AUTO
    : (chatSessionConfig.codeHarnessModel ?? CODE_HARNESS_SESSION_MODEL_AUTO)

  const triggerLabel =
    selectedId === CODE_HARNESS_SESSION_MODEL_AUTO
      ? 'Auto'
      : (presets.find((p) => p.id === selectedId)?.label ?? selectedId)

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen} modal={true}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          disabled={isLoading}
          className={`text-xs text-foreground/50 hover:text-foreground py-2 px-3 rounded-full h-auto gap-1.5 ${isOpen ? 'bg-accent/50 text-accent-foreground' : ''} cursor-pointer max-w-[9rem] sm:max-w-[11rem]`}
          onClick={() => setIsOpen((prev: boolean) => !prev)}
          title={`Harness model (${CODE_HARNESS_OPTIONS[harness]?.name ?? harness})`}
        >
          <CpuIcon className="size-3.5 shrink-0 opacity-70" />
          <span className="truncate">{triggerLabel}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-84 p-0 mr-2">
        <div className="border-b border-border px-3 py-2 text-xs text-muted-foreground">
          Model — {CODE_HARNESS_OPTIONS[harness]?.name ?? harness}. Auto uses
          harness defaults (no{' '}
          <code className="text-[10px]">--model</code> /{' '}
          <code className="text-[10px]">-m</code>).
        </div>
        <div className="flex max-h-[min(70vh,24rem)] flex-col gap-1 overflow-y-auto p-2">
          <button
            type="button"
            onClick={() => {
              setChatSessionConfig({
                ...chatSessionConfig,
                codeHarnessModel: undefined,
              })
              setIsOpen(false)
            }}
            className={`w-full rounded-md p-0 text-left text-sm outline-none cursor-pointer ${
              selectedId === CODE_HARNESS_SESSION_MODEL_AUTO
                ? 'bg-primary/20'
                : 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50'
            }`}
          >
            <div className="flex items-center gap-2 p-2">
              <div className="size-3">
                {selectedId === CODE_HARNESS_SESSION_MODEL_AUTO ? (
                  <CheckIcon className="size-3 stroke-foreground" />
                ) : null}
              </div>
              <div>
                <span className="font-medium">Auto</span>
                <p className="text-[10px] text-muted-foreground">
                  Let the harness pick (config / session default)
                </p>
              </div>
            </div>
          </button>
          {presets.map((opt) => (
            <button
              type="button"
              key={opt.id}
              onClick={() => {
                setChatSessionConfig({
                  ...chatSessionConfig,
                  codeHarnessModel: opt.id,
                })
                setIsOpen(false)
              }}
              className={`w-full rounded-md p-0 text-left text-sm outline-none cursor-pointer ${
                opt.id === selectedId
                  ? 'bg-primary/20'
                  : 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50'
              }`}
            >
              <div className="flex items-start gap-2 p-2">
                <div className="size-3 pt-0.5">
                  {opt.id === selectedId ? (
                    <CheckIcon className="size-3 stroke-foreground" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <span>{opt.label}</span>
                  {opt.description ? (
                    <p className="text-[10px] text-muted-foreground">
                      {opt.description}
                    </p>
                  ) : null}
                </div>
              </div>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
