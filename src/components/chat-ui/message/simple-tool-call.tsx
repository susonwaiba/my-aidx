import { CopyToClipboard } from '@/components/common/copy-to-clipboard'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ChevronDown, ChevronUp, MoveRightIcon } from 'lucide-react'
import { useMemo, useState } from 'react'

export interface SimpleToolCallProps {
  toolPart: {
    type?: string
    state?: string
    input?: string | Record<string, any>
    toolCallId?: string
    output?: string | Record<string, any>
  }
}

export const TAB_SIZE = 4

export function SimpleToolCall(props: SimpleToolCallProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false)

  const toolStateColorClassNames = useMemo(() => {
    if (
      props?.toolPart?.state === 'success' ||
      props?.toolPart?.state === 'output-available'
    ) {
      return 'text-green-500/80'
    }
    if (
      props?.toolPart?.state === 'error' ||
      props?.toolPart?.state === 'output-error'
    ) {
      return 'text-red-500/80'
    }
    return ''
  }, [props.toolPart])

  const toolInput = useMemo(() => {
    return JSON.stringify(
      JSON.parse(JSON.stringify(props?.toolPart?.input ?? {})),
      null,
      TAB_SIZE
    )
  }, [props.toolPart])

  const toolShortInput = useMemo(() => {
    if ((props?.toolPart?.input as any)?.description) {
      return (props?.toolPart?.input as any)?.description
    }
    if ((props?.toolPart?.input as any)?.command) {
      return (props?.toolPart?.input as any)?.command
    }
    if ((props?.toolPart?.input as any)?.relativePath) {
      return (props?.toolPart?.input as any)?.relativePath
    } else if ((props?.toolPart?.input as any)?.filePath) {
      return (props?.toolPart?.input as any)?.filePath
    } else if ((props?.toolPart?.input as any)?.file_path) {
      return (props?.toolPart?.input as any)?.file_path
    }
    return JSON.stringify(props?.toolPart?.input ?? {})
  }, [props.toolPart, toolInput])

  const toolOutput = useMemo(() => {
    if (typeof props?.toolPart?.output === 'string') {
      if (
        props?.toolPart?.output.at(0) === '{' &&
        props?.toolPart?.output.at(1) === '"' &&
        props?.toolPart?.output.at(props?.toolPart?.output.length - 1) === '}'
      ) {
        return JSON.stringify(
          JSON.parse(props?.toolPart?.output ?? '{}'),
          null,
          TAB_SIZE
        )
      }
      return props?.toolPart?.output
    }
    if (typeof props?.toolPart?.output === 'object') {
      return JSON.stringify(
        JSON.parse(JSON.stringify(props?.toolPart?.output ?? {})),
        null,
        TAB_SIZE
      )
    }
    return ''
  }, [props.toolPart])

  return (
    <div>
      <div className="flex items-center gap-2">
        <MoveRightIcon
          className={cn('size-5 min-w-5', toolStateColorClassNames)}
        />
        <span className={cn('font-bold', toolStateColorClassNames)}>
          {props?.toolPart?.type}
        </span>
        <span>-</span>
        <span className="text-xs line-clamp-1">{toolShortInput}</span>
        <Button
          className="cursor-pointer rounded-lg"
          variant="ghost"
          size="icon-xs"
          onClick={() => {
            setIsOpen(!isOpen)
          }}
        >
          {isOpen ? (
            <ChevronUp className="size-5" />
          ) : (
            <ChevronDown className="size-5" />
          )}
        </Button>
      </div>
      {isOpen ? (
        <div className="text-xs w-full border-1 border-primary-foreground/50 hover:border-primary-foreground rounded-lg p-3">
          <div className="relative mb-2">
            <div className="font-bold mb-1">Input:</div>
            <CopyToClipboard
              className="absolute right-0 top-0 size-4"
              text={toolInput}
            />
            <pre className="w-full overflow-auto whitespace-pre pb-2">
              {toolInput}
            </pre>
          </div>
          <div className="relative">
            <div className="font-bold mb-1">Output:</div>
            <CopyToClipboard
              className="absolute right-0 top-0 size-4"
              text={toolOutput}
            />
            <pre className="w-full overflow-auto whitespace-pre pb-2">
              {toolOutput}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  )
}
