import type { ChangeEvent } from 'react'
import { Button } from '@/components/ui/button'
import { ClockPlusIcon, GlobeIcon, PaperclipIcon, PlusIcon } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface ChatAddInputProps {
  isLoading?: boolean
  onFileChange?: (e: ChangeEvent<HTMLInputElement>) => void
}

export default function ChatAddInput({
  isLoading,
  onFileChange,
}: ChatAddInputProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          disabled={isLoading}
          className="text-foreground/50 hover:text-foreground rounded-full h-9 w-9 cursor-pointer"
        >
          <PlusIcon className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-54">
        <DropdownMenuGroup>
          <DropdownMenuItem className="py-2" disabled>
            <ClockPlusIcon className="size-4" />
            Reference chats
          </DropdownMenuItem>
          <DropdownMenuItem className="py-2" disabled>
            <GlobeIcon className="size-4" />
            Attach webpage
          </DropdownMenuItem>
          <DropdownMenuItem className="py-2 cursor-pointer" asChild>
            <label htmlFor="file-upload">
              <input
                type="file"
                multiple
                onChange={onFileChange}
                className="hidden"
                id="file-upload"
              />
              <PaperclipIcon className="size-4" />
              Attach files
            </label>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
