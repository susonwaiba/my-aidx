import { Link } from '@tanstack/react-router'
import { CheckCircle, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { WrenchIcon } from 'lucide-react'

interface ChatSidebarActiveProjectProps {
  project:
    | {
        id: string
        name: string
      }
    | null
    | undefined
}

export function ChatSidebarActiveProject({
  project,
}: ChatSidebarActiveProjectProps) {
  if (!project) return null

  return (
    <SidebarGroup className="py-0">
      <SidebarGroupLabel>Active project</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <div className="flex items-center justify-between pl-2 py-1">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <CheckCircle className="w-4 h-4 text-primary flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium truncate">
                      {project.name}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0"
                  title="Edit project"
                  asChild
                >
                  <Link to={`/p/${project.id}/edit`}>
                    <WrenchIcon className="size-3.5" />
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0"
                  title="Deselect project"
                  asChild
                >
                  <Link to={'/'}>
                    <X className="size-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
