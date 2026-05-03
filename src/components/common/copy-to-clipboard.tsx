'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { copyToClipboard } from '@/lib/browser-helper'
import { CheckIcon, CopyIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface CopyToClipboardProps {
  text: string
  className?: string
  iconClassName?: string
  size?: 'sm' | 'md' | 'lg'
}

export function CopyToClipboard({
  text,
  className,
  iconClassName,
  size,
}: CopyToClipboardProps) {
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

  return (
    <Button
      variant="ghost"
      size={
        size === 'md'
          ? 'icon'
          : size === 'sm'
            ? 'icon-sm'
            : size === 'lg'
              ? 'icon-lg'
              : 'icon'
      }
      className={cn(
        size === 'md' ? 'size-8' : '',
        size === 'sm' ? 'size-5' : '',
        size === 'lg' ? 'size-10' : '',
        className
      )}
      onClick={handleCopy}
    >
      {copied ? (
        <CheckIcon
          className={cn(
            size === 'md' ? 'size-4' : '',
            size === 'sm' ? 'size-3' : '',
            size === 'lg' ? 'size-6' : '',
            'text-green-500',
            iconClassName
          )}
        />
      ) : (
        <CopyIcon
          className={cn(
            size === 'md' ? 'size-4' : '',
            size === 'sm' ? 'size-3' : '',
            size === 'lg' ? 'size-6' : '',
            iconClassName
          )}
        />
      )}
    </Button>
  )
}
