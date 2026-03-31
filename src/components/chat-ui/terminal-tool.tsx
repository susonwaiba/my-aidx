'use client'

import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'
import {
  CheckCircle,
  ChevronDown,
  Copy,
  Loader2,
  Terminal,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'

export type TerminalToolProps = {
  toolCallId?: string
  command: string
  state:
    | 'input-streaming'
    | 'input-available'
    | 'output-available'
    | 'output-error'
  stdout?: string
  stderr?: string
  exitCode?: number
  defaultOpen?: boolean
  className?: string
}

function TerminalOutput({
  output,
  label,
  variant,
}: {
  output: string
  label: string
  variant: 'default' | 'error'
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    await navigator.clipboard.writeText(output)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span
          className={cn(
            'text-xs font-medium',
            variant === 'error' ? 'text-red-500' : 'text-muted-foreground'
          )}
        >
          {label}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-1.5 text-muted-foreground hover:text-foreground"
          onClick={handleCopy}
        >
          {copied ? (
            <span className="text-xs">Copied!</span>
          ) : (
            <Copy className="h-3 w-3" />
          )}
        </Button>
      </div>
      <div
        className={cn(
          'bg-black/5 dark:bg-white/5 rounded border overflow-auto max-h-64',
          variant === 'error' && 'border-red-200 dark:border-red-900'
        )}
      >
        <pre
          className={cn(
            'p-2 font-mono text-xs leading-5 overflow-x-auto whitespace-pre',
            variant === 'error'
              ? 'text-red-600 dark:text-red-400'
              : 'text-foreground'
          )}
        >
          {output}
        </pre>
      </div>
    </div>
  )
}

export function TerminalTool({
  toolCallId,
  command,
  state,
  stdout,
  stderr,
  exitCode,
  defaultOpen = false,
  className,
}: TerminalToolProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  const getStateIcon = () => {
    switch (state) {
      case 'input-streaming':
        return <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
      case 'input-available':
        return <Terminal className="h-4 w-4 text-orange-500" />
      case 'output-available':
        return exitCode === 0 ? (
          <CheckCircle className="h-4 w-4 text-green-500" />
        ) : (
          <XCircle className="h-4 w-4 text-orange-500" />
        )
      case 'output-error':
        return <XCircle className="h-4 w-4 text-red-500" />
      default:
        return <Terminal className="text-muted-foreground h-4 w-4" />
    }
  }

  const getStateLabel = () => {
    switch (state) {
      case 'input-streaming':
        return 'Running'
      case 'input-available':
        return 'Ready'
      case 'output-available':
        return exitCode === 0 ? 'Success' : 'Failed'
      case 'output-error':
        return 'Error'
      default:
        return 'Pending'
    }
  }

  return (
    <div
      className={cn(
        'border-border mt-3 overflow-hidden rounded-lg border',
        className
      )}
    >
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            className="bg-background h-auto w-full justify-between rounded-b-none px-3 py-2 font-normal"
          >
            <div className="flex items-center gap-2">
              {getStateIcon()}
              <Terminal className="h-4 w-4" />
              <span className="font-mono text-sm font-medium">Terminal</span>
              <span
                className={cn(
                  'px-2 py-0.5 rounded-full text-xs font-medium',
                  state === 'output-available' &&
                    exitCode === 0 &&
                    'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
                  state === 'output-available' &&
                    exitCode !== 0 &&
                    'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
                  state === 'output-error' &&
                    'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
                  state === 'input-streaming' &&
                    'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
                  state === 'input-available' &&
                    'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                )}
              >
                {getStateLabel()}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <ChevronDown className={cn('h-4 w-4', isOpen && 'rotate-180')} />
            </div>
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent
          className={cn(
            'border-border border-t',
            'data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down overflow-hidden'
          )}
        >
          <div className="bg-background space-y-3 p-3">
            <div>
              <span className="text-muted-foreground mb-1 block text-xs font-medium">
                Command
              </span>
              <div className="bg-black/5 dark:bg-white/5 rounded border p-2 font-mono text-sm">
                <code className="text-foreground">{command}</code>
              </div>
            </div>

            {state === 'output-available' || state === 'output-error' ? (
              <>
                {stdout && (
                  <TerminalOutput
                    output={stdout}
                    label="stdout"
                    variant="default"
                  />
                )}
                {stderr && (
                  <TerminalOutput
                    output={stderr}
                    label="stderr"
                    variant="error"
                  />
                )}
                {exitCode !== undefined && (
                  <div className="text-xs text-muted-foreground">
                    Exit code:{' '}
                    <span
                      className={
                        exitCode === 0 ? 'text-green-500' : 'text-red-500'
                      }
                    >
                      {exitCode}
                    </span>
                  </div>
                )}
              </>
            ) : state === 'input-streaming' ? (
              <div className="text-muted-foreground text-sm flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Executing command...
              </div>
            ) : null}

            {toolCallId && (
              <div className="text-muted-foreground border-t border-muted/20 pt-2 text-xs">
                <div className="font-mono">
                  <span>Call ID: </span>
                  <span>{toolCallId}</span>
                </div>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
