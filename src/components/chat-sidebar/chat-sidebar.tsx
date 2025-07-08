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
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import { Link, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { useChatContext } from '@/components/chat-provider/chat-provider'

export function ChatSidebar() {
  const { state: sidebarState } = useSidebar()
  const location = useLocation()
  const { state: { sidebarChats, isSidebarLoading } } = useChatContext()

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
                <Link to="/search">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Search"
                  >
                    <SearchIcon className="w-4 h-4" />
                  </Button>
                </Link>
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
              {isSidebarLoading ? (
                <SidebarMenuItem>
                  <div className="flex items-center gap-2 px-2 py-1 text-sm text-muted-foreground">
                    <span>Loading chats...</span>
                  </div>
                </SidebarMenuItem>
              ) : sidebarChats.length === 0 ? (
                <SidebarMenuItem>
                  <div className="flex items-center gap-2 px-2 py-1 text-sm text-muted-foreground">
                    <span>No chats yet</span>
                  </div>
                </SidebarMenuItem>
              ) : (
                sidebarChats.map((chat) => (
                  <SidebarMenuItem key={chat.id}>
                    <SidebarMenuButton asChild>
                      <Link
                        to={`/c/${chat.id}`}
                        className={`${location.pathname === `/c/${chat.id}` ? 'bg-accent' : ''}`}
                      >
                        <span>{chat.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}
