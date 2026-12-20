import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { CheckIcon } from 'lucide-react'
import { useChatSessionContext } from '@/context/chat-session'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { CODE_HARNESS_OPTIONS } from '@/components/chat-ui/code-harness-options'
import { CodeHarnessIcon } from '@/components/chat-ui/code-harness-icon'
import {
  effectiveCodeHarnessForChat,
  isChatHarnessLocked,
} from '@/lib/code-harness-session'
import { apiRequest } from '@/lib/api'

interface CodeHarnessSelectorProps {
  isLoading?: boolean
}

export default function CodeHarnessSelector({
  isLoading,
}: CodeHarnessSelectorProps) {
  const { selectedChat } = useChatSidebarContext()
  const { chatSessionConfig, setChatSessionConfig } = useChatSessionContext()
  const [isOpen, setIsOpen] = useState<boolean>(false)

  const { data: enabledHarnesses = [] } = useQuery({
    queryKey: ['enabled-code-harnesses'],
    queryFn: async () => {
      const res = await apiRequest('/api/code-harnesses')
      const data = await res.json() as Array<{ name: string }>
      return data.map((h) => h.name)
    },
    staleTime: 30_000,
  })

  const enabledSet = new Set(enabledHarnesses)

  const isHarnessLocked = isChatHarnessLocked(selectedChat)
  const selectedHarness = effectiveCodeHarnessForChat(
    selectedChat,
    chatSessionConfig.codeHarness
  )
  const selectedOption = CODE_HARNESS_OPTIONS[selectedHarness]

  const availableHarnesses = Object.values(CODE_HARNESS_OPTIONS).filter(
    (h) => enabledSet.has(h.id)
  )

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open: boolean) => {
        if (isHarnessLocked) {
          return
        }
        setIsOpen(open)
      }}
      modal={true}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          disabled={isLoading || isHarnessLocked}
          className={`text-xs text-foreground/50 hover:text-foreground py-2 px-3 rounded-full h-auto gap-2 ${isOpen ? 'bg-accent/50 text-accent-foreground' : ''} ${isHarnessLocked ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}
          title={
            isHarnessLocked
              ? 'Harness is fixed for this chat (session resume only works for the same CLI).'
              : undefined
          }
          onClick={() => {
            if (!isHarnessLocked) {
              setIsOpen(!isOpen)
            }
          }}
        >
          <CodeHarnessIcon harnessId={selectedHarness} className="size-4" />
          <span>{selectedOption?.name || 'Select Harness'}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-84 p-0 mr-2">
        <div className="flex flex-col gap-1 p-2">
          {availableHarnesses.length === 0 && (
            <p className="text-sm text-muted-foreground p-2">No harnesses enabled.</p>
          )}
          {availableHarnesses.map((harness) => (
            <button
              key={harness.id}
              onClick={() => {
                setChatSessionConfig({
                  ...chatSessionConfig,
                  codeHarness: harness.id,
                  // Models belong to one harness; go back to Auto on a switch.
                  ...(harness.id !== selectedHarness
                    ? { codeHarnessModel: undefined }
                    : {}),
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
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <CodeHarnessIcon harnessId={harness.id} className="size-4" />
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
