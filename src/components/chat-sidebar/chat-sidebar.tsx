import { FolderIcon, PenBoxIcon, SearchIcon, SquarePenIcon } from 'lucide-react'

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import { Link, NavLink, useLocation } from 'react-router'
import { Button } from '../ui/button'

// Menu items.
const items = [
  {
    title: 'Chat title 0',
    url: '/c/chat-0',
  },
]
for (let i = 0; i < 50; i++) {
  items.push({
    title: `Chat title ${i + 1}`,
    url: `/c/chat-${i + 1}`,
  })
}

export function ChatSidebar() {
  const { state: sidebarState } = useSidebar()
  const location = useLocation()

  return (
    <Sidebar>
      <SidebarContent className="gap-0 relative" style={{ minHeight: '100vh' }}>
        <SidebarHeader className="sticky top-0 left-0 bg-sidebar z-10 w-full">
          <div className="flex items-center justify-between">
            <div className="py-2 px-2 font-bold">AI-DX</div>
            {sidebarState === 'expanded' ? (
              <div className="flex items-center gap-1">
                <SidebarTrigger
                  className="h-9 w-9"
                  size="icon"
                  title="Toggle sidebar"
                />
                <Link to="/">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="New chat"
                  >
                    <PenBoxIcon className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            ) : null}
          </div>
        </SidebarHeader>
        <SidebarGroup className="py-0">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    to={'/'}
                    className={`${location.pathname === '/' ? 'bg-accent' : ''}`}
                  >
                    <SquarePenIcon />
                    <span>New chat</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    to={'/search'}
                    className={`${location.pathname === '/search' ? 'bg-accent' : ''}`}
                  >
                    <SearchIcon />
                    <span>Search</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    to={'/projects'}
                    className={`${location.pathname === '/projects' ? 'bg-accent' : ''}`}
                  >
                    <FolderIcon />
                    <span>Projects</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup className="py-0">
          <SidebarGroupLabel>Chats</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <Link
                      to={item.url}
                      className={`${location.pathname === item.url ? 'bg-accent' : ''}`}
                    >
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}
