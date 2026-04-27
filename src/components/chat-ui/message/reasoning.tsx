import { Markdown } from '@/components/prompt-kit/markdown'
import { safeMarkdownString } from '@/lib/chat-helper'

export interface ReasoningProps {
  content?: string
}
export function Reasoning(props: ReasoningProps) {
  if (!props.content) {
    return null
  }
  return (
    <>
      <div className="text-xs font-bold text-zinc-500">Thinking:</div>
      <div className="border-l-2 border-l-slate-200 px-2 dark:border-l-slate-700">
        <Markdown className="chat-message prose prose-sm dark:prose-invert max-w-full">
          {safeMarkdownString(props.content)}
        </Markdown>
      </div>
    </>
  )
}
