import { CopyToClipboard } from '@/components/common/copy-to-clipboard'
import { Button } from '@/components/ui/button'
import { parseJsonObject } from '@/lib/parse-json-object-helper'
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
    description?: string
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

  const parsedToolInput = useMemo(
    () => parseJsonObject(props?.toolPart?.input),
    [props.toolPart]
  )

  const toolInput = useMemo(() => {
    return typeof props?.toolPart?.input === 'string'
      ? props?.toolPart?.input
      : JSON.stringify(parsedToolInput, null, TAB_SIZE)
  }, [parsedToolInput])

  const toolShortInput = useMemo(() => {
    if (props.toolPart.description) {
      return props.toolPart.description
    } else if (
      typeof parsedToolInput === 'object' &&
      parsedToolInput !== null
    ) {
      if ('description' in parsedToolInput) {
        return String((parsedToolInput as Record<string, unknown>).description)
      }
      if ('command' in parsedToolInput) {
        return String((parsedToolInput as Record<string, unknown>).command)
      }
      if ('relativePath' in parsedToolInput) {
        return String((parsedToolInput as Record<string, unknown>).relativePath)
      }
      if ('filePath' in parsedToolInput) {
        return String((parsedToolInput as Record<string, unknown>).filePath)
      }
      if ('file_path' in parsedToolInput) {
        return String((parsedToolInput as Record<string, unknown>).file_path)
      }
    }
    return toolInput
  }, [parsedToolInput, toolInput])

  const toolOutput = useMemo(() => {
    const output = props?.toolPart?.output
    if (typeof output === 'string') {
      const parsed = parseJsonObject(output)
      if (Object.keys(parsed).length > 0) {
        return JSON.stringify(parsed, null, TAB_SIZE)
      }
      return output
    }
    const parsed = parseJsonObject(output)
    return JSON.stringify(parsed, null, TAB_SIZE)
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
              className="absolute right-0 top-0"
              size="sm"
              text={toolInput}
            />
            <pre className="w-full overflow-auto whitespace-pre pb-2">
              {toolInput}
            </pre>
          </div>
          <div className="relative">
            <div className="font-bold mb-1">Output:</div>
            <CopyToClipboard
              className="absolute right-0 top-0"
              size="sm"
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
