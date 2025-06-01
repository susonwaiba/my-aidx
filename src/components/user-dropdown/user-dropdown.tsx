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

export function UserDropdown() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon">
          <UserCircleIcon className="w-4 h-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>susonwaiba@gmail.com</DropdownMenuLabel>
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
        <Link to="/help">
          <DropdownMenuItem>
            <HelpCircleIcon className="w-4 h-4" />
            <span>Help</span>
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
        <Link to="/logout">
          <DropdownMenuItem>
            <LogOutIcon className="w-4 h-4" />
            <span>Logout</span>
          </DropdownMenuItem>
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
