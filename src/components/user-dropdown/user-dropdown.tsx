import {
  ExternalLinkIcon,
  HelpCircleIcon,
  LogOutIcon,
  SettingsIcon,
  SquareChevronRightIcon,
  UserCircleIcon,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Link } from 'react-router'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/auth-provider'

export function UserDropdown() {
  const { currentUser } = useAuth()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon">
          <UserCircleIcon className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <div className="flex flex-col items-center gap-2">
            <UserCircleIcon className="size-8 text-gray-500 dark:text-gray-400" />
            <div className="flex flex-col">
              <p className="text-lg font-bold text-center">
                {`${currentUser?.firstName} ${currentUser?.lastName}`}
              </p>
              <p>{currentUser?.email}</p>
            </div>
          </div>
        </DropdownMenuLabel>
        <Separator className="my-2" />
        <Link to="/profile">
          <DropdownMenuItem>
            <UserCircleIcon className="w-4 h-4" />
            <span>Profile</span>
          </DropdownMenuItem>
        </Link>
        <Link to="/settings">
          <DropdownMenuItem>
            <SettingsIcon className="w-4 h-4" />
            <span>Settings</span>
          </DropdownMenuItem>
        </Link>
        <Link to="/keyboard-shortcuts">
          <DropdownMenuItem>
            <HelpCircleIcon className="w-4 h-4" />
            <span>Keyboard shortcuts</span>
          </DropdownMenuItem>
        </Link>
        <Link to="/command">
          <DropdownMenuItem>
            <SquareChevronRightIcon className="w-4 h-4" />
            <span>Command palette</span>
          </DropdownMenuItem>
        </Link>
        <Separator className="my-2" />
        <Link to="/release-notes">
          <DropdownMenuItem>
            <ExternalLinkIcon className="w-4 h-4" />
            <span>Release notes</span>
          </DropdownMenuItem>
        </Link>
        <Link to="/terms-and-conditions">
          <DropdownMenuItem>
            <ExternalLinkIcon className="w-4 h-4" />
            <span>Help</span>
          </DropdownMenuItem>
        </Link>
        <Separator className="my-2" />
        <a href="/api/logout">
          <DropdownMenuItem>
            <LogOutIcon className="w-4 h-4" />
            <span>Logout</span>
          </DropdownMenuItem>
        </a>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
