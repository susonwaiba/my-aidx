import { MessageAction } from '@/components/prompt-kit/message'
import { Button } from '@/components/ui/button'
import { InfoIcon } from 'lucide-react'
import { useState } from 'react'

export interface ChatUsageContentProps {
  usage_metadata: any
  response_metadata: any
  content_length?: number
}

export function ChatUsageContent(props: ChatUsageContentProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false)
  const usage = props?.usage_metadata ?? {}
  const meta = props?.response_metadata ?? {}

  // number with commas
  const num = (v?: number) => (v ?? 0).toLocaleString()

  // nanoseconds → milliseconds
  const nsToMs = (ns?: number) => (ns ?? 0) / 1_000_000

  // smart duration display
  const duration = (ns?: number) => {
    const ms = nsToMs(ns)
    if (ms < 1000) return `${ms.toFixed(0)} ms`
    if (ms < 60_000) return `${(ms / 1000).toFixed(2)} s`
    return `${(ms / 60_000).toFixed(2)} min`
  }

  // tokens per second (corrected)
  const tokensPerSec = (tokens?: number, ns?: number) => {
    const seconds = nsToMs(ns) / 1000
    if (!tokens || !seconds) return '–'
    return `${(tokens / seconds).toFixed(2)} t/s`
  }

  const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 12,
        opacity: 0.9,
      }}
    >
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )

  return (
    <MessageAction
      className="p-0 bg-muted text-muted-foreground"
      delayDuration={100}
      open={isOpen}
      onOpenChange={setIsOpen}
      tooltip={
        <div
          className="bg-muted rounded-md relative p-4 z-10 border-2 border-foreground"
          style={{ fontSize: 13, lineHeight: 1.6, minWidth: 260 }}
        >
          {/* Tokens */}
          <section style={{ marginBottom: 10 }}>
            <strong>Tokens 🧮</strong>
            <Row label="Input" value={num(usage.input_tokens)} />
            <Row label="Output" value={num(usage.output_tokens)} />
            <Row label="Total" value={num(usage.total_tokens)} />
          </section>

          {/* Time */}
          <section style={{ marginBottom: 10 }}>
            <strong>Time ⏱️</strong>
            <Row label="Load" value={duration(meta.load_duration)} />
            <Row
              label="Prompt Eval"
              value={duration(meta.prompt_eval_duration)}
            />
            <Row label="Eval" value={duration(meta.eval_duration)} />
            <Row label="Total" value={duration(meta.total_duration)} />
          </section>

          {/* Speed */}
          <section style={{ marginBottom: 10 }}>
            <strong>Speed 🚀</strong>
            <Row
              label="Input"
              value={tokensPerSec(
                usage.input_tokens,
                meta.load_duration + meta.prompt_eval_duration
              )}
            />
            <Row
              label="Output"
              value={tokensPerSec(usage.output_tokens, meta.eval_duration)}
            />
            <Row
              label="Overall"
              value={tokensPerSec(usage.total_tokens, meta.total_duration)}
            />
          </section>

          {/* Text */}
          <section>
            <strong>Text 📝</strong>
            <Row label="Characters" value={num(props?.content_length)} />
          </section>
        </div>
      }
    >
      <Button
        variant="ghost"
        size="icon"
        className="rounded-full"
        onClick={() => {
          setIsOpen(!isOpen)
        }}
      >
        <InfoIcon />
      </Button>
    </MessageAction>
  )
}
