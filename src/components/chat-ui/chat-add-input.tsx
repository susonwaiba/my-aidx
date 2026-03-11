import { useState } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { ClockPlusIcon, GlobeIcon, PaperclipIcon, PlusIcon } from 'lucide-react'

interface ChatAddInputProps {
  isLoading?: boolean
  handleFileChange?: any
}

export default function ChatAddInput({
  isLoading,
  handleFileChange,
}: ChatAddInputProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false)

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen} modal={true}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          disabled={isLoading}
          className={`text-foreground/50 hover:text-foreground rounded-full h-9 w-9 ${isOpen ? 'bg-accent/50 text-accent-foreground' : ''} cursor-pointer`}
          onClick={() => setIsOpen((prev: boolean) => !prev)}
        >
          <PlusIcon className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-54 p-0 mr-2">
        <div
          className="overflow-y-auto flex flex-col gap-1 p-1"
          style={{ maxHeight: 'calc(80vh - 80px)' }}
        >
          <button className="flex items-center gap-2 w-full py-1.5 px-2 text-left text-sm rounded-md outline-none cursor-pointer hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50">
            <ClockPlusIcon className="size-4" />
            <span>Reference chats</span>
          </button>
          <button className="flex items-center gap-2 w-full py-1.5 px-2 text-left text-sm rounded-md outline-none cursor-pointer hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50">
            <GlobeIcon className="size-4" />
            <span>Attach webpage</span>
          </button>
          <label
            htmlFor="file-upload"
            className="flex items-center gap-2 w-full py-1.5 px-2 text-left text-sm rounded-md outline-none cursor-pointer hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50"
          >
            <input
              type="file"
              multiple
              onChange={handleFileChange}
              className="hidden"
              id="file-upload"
            />
            <PaperclipIcon className="size-4" />
            <span>Attach files</span>
          </label>
        </div>
      </PopoverContent>
    </Popover>
  )
}
