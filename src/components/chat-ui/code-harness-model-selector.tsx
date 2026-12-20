import { useMemo, useState } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CheckIcon, CpuIcon, XIcon } from 'lucide-react'
import { useIsMobile } from '@/hooks/use-mobile'
import { useAppContext } from '@/context/app'
import { useChatSessionContext } from '@/context/chat-session'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { CODE_HARNESS_OPTIONS } from '@/components/chat-ui/code-harness-options'
import {
  CODE_HARNESS_SESSION_MODEL_AUTO,
  effectiveCodeHarnessForChat,
  harnessModelForHarness,
} from '@/lib/code-harness-session'

interface CodeHarnessModelSelectorProps {
  isLoading?: boolean
}

export default function CodeHarnessModelSelector({
  isLoading,
}: CodeHarnessModelSelectorProps) {
  const { selectedChat } = useChatSidebarContext()
  const { chatSessionConfig, setChatSessionConfig } = useChatSessionContext()
  const { availableModels } = useAppContext()
  const isMobile = useIsMobile()
  const [isOpen, setIsOpen] = useState<boolean>(false)
  const [modelSearchQuery, setModelSearchQuery] = useState('')

  const harness = effectiveCodeHarnessForChat(
    selectedChat,
    chatSessionConfig.codeHarness
  )
  const presets = useMemo(
    () => availableModels.filter((m) => m.harness === harness),
    [availableModels, harness]
  )
  /** Provider worth showing: OpenCode's backend (ollama, nvidia, …). Other harnesses store their own name. */
  const providerLabel = (p: { provider: string | null }) =>
    p.provider && p.provider !== harness ? p.provider : null
  const normalizedQuery = modelSearchQuery.trim().toLowerCase()
  const filteredPresets = useMemo(
    () =>
      presets.filter(
        (p) =>
          p.label.toLowerCase().includes(normalizedQuery) ||
          p.code.toLowerCase().includes(normalizedQuery) ||
          (p.provider?.toLowerCase().includes(normalizedQuery) ?? false)
      ),
    [presets, normalizedQuery]
  )
  const showAuto = 'auto'.includes(normalizedQuery)

  const selectedId =
    harnessModelForHarness(
      chatSessionConfig.codeHarnessModel,
      presets,
      harness
    ) ?? CODE_HARNESS_SESSION_MODEL_AUTO

  const selectedPreset = presets.find((p) => p.id === selectedId)
  const selectedProvider = selectedPreset ? providerLabel(selectedPreset) : null
  const triggerLabel = selectedPreset?.label ?? 'Auto'

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen} modal={true}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          disabled={isLoading}
          className={`text-xs text-foreground/50 hover:text-foreground py-2 px-3 rounded-full h-auto gap-1.5 ${isOpen ? 'bg-accent/50 text-accent-foreground' : ''} cursor-pointer max-w-[9rem] sm:max-w-[11rem]`}
          onClick={() => setIsOpen(!isOpen)}
          title={`Harness model (${CODE_HARNESS_OPTIONS[harness]?.name ?? harness})${
            selectedPreset
              ? `: ${selectedProvider ? `${selectedProvider}/` : ''}${selectedPreset.code}`
              : ''
          }`}
        >
          <CpuIcon className="size-3.5 shrink-0 opacity-70" />
          <span className="truncate">{triggerLabel}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-84 p-0 mr-2">
        {presets.length > 6 && !isMobile ? (
          <div className="p-2 border-b border-border">
            <div className="relative">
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
          </div>
        ) : null}
        <div className="flex max-h-[min(70vh,24rem)] flex-col gap-1 overflow-y-auto p-2">
          {showAuto ? (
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
                <div className="flex items-center gap-2">
                  <span className="font-medium">Auto</span>
                  <p className="text-[10px] text-muted-foreground">Default</p>
                </div>
              </div>
            </button>
          ) : null}
          {!showAuto && filteredPresets.length === 0 ? (
            <div className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">
              No model found
            </div>
          ) : null}
          {filteredPresets.map((opt) => (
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
                <div className="min-w-0 flex items-center gap-2 flex-1">
                  <span className="truncate">{opt.label}</span>
                  {opt.description ? (
                    <p className="text-[10px] text-muted-foreground">
                      {opt.description}
                    </p>
                  ) : null}
                </div>
                {providerLabel(opt) ? (
                  <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {providerLabel(opt)}
                  </span>
                ) : null}
              </div>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
