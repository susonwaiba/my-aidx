import { safeMarkdownString } from '@/lib/chat-helper'

export interface ReasoningProps {
  content?: string
}
export function Reasoning(props: ReasoningProps) {
  if (!props.content) {
    return null
  }
  return (
    <div className="text-sm border-l-2 border-l-slate-200 px-2 dark:border-l-slate-700 whitespace-pre-line">
      <p>{safeMarkdownString(props.content)}</p>
    </div>
  )
}
