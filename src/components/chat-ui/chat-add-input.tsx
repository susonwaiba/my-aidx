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
  handleFileChange?: any
}

export default function ChatAddInput({
  isLoading,
  handleFileChange,
}: ChatAddInputProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          disabled={isLoading}
          className={`text-foreground/50 hover:text-foreground rounded-full h-9 w-9 cursor-pointer`}
        >
          <PlusIcon className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-54">
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <ClockPlusIcon className="size-4" />
            Reference chats
          </DropdownMenuItem>
          <DropdownMenuItem>
            <GlobeIcon className="size-4" />
            Attach webpage
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <label htmlFor="file-upload">
              <input
                type="file"
                multiple
                onChange={handleFileChange}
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
