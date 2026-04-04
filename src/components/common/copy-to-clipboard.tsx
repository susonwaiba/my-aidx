'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { copyToClipboard } from '@/lib/browser-helper'
import { CheckIcon, CopyIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface CopyToClipboardProps {
  text: string
  className?: string
}

export function CopyToClipboard({ text, className }: CopyToClipboardProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      const isCopied = await copyToClipboard(text)
      if (isCopied) {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    } catch (err: any) {
      console.log('Error while copy:', err)
    }
  }
 // absolute top-0 right-0
  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn('h-8 w-8', className)}
      onClick={handleCopy}
    >
      {copied ? (
        <CheckIcon className="h-4 w-4 text-green-500" />
      ) : (
        <CopyIcon className="h-4 w-4" />
      )}
    </Button>
  )
}
