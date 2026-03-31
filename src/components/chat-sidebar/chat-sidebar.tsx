import { FolderIcon, SearchIcon, MessageCirclePlusIcon } from 'lucide-react'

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
import { Link, useLocation } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { useChatSessionContext } from '@/context/chat-session'
import { ChatSidebarActiveProject } from './chat-sidebar-active-project'
import { ChatSidebarItem } from './chat-sidebar-item'

export function ChatSidebar() {
  const { isLoading, recentChats, selectedProject, setSelectedChat } =
    useChatSidebarContext()
  const { setIsGenerating } = useChatSessionContext()
  const location = useLocation()
  const { state: sidebarState } = useSidebar()

  return (
    <Sidebar>
      <SidebarContent className="gap-0 relative h-[100svh]">
        <SidebarHeader className="sticky top-0 left-0 bg-sidebar z-10 w-full">
          <div className="flex items-center justify-between">
            <div className="py-2 px-2 font-bold">AI-DX</div>
            {sidebarState === 'expanded' ? (
              <div className="flex items-center gap-1">
                <SidebarTrigger
                  className="h-9 w-9 cursor-pointer"
                  size="icon"
                  title="Toggle sidebar"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title="Search"
                  className="cursor-pointer"
                  asChild
                >
                  <Link to="/search">
                    <SearchIcon className="w-4 h-4" />
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title="New chat"
                  className="cursor-pointer"
                  asChild
                >
                  <Link to={selectedProject ? `/p/${selectedProject.id}` : `/`}>
                    <MessageCirclePlusIcon className="w-4 h-4" />
                  </Link>
                </Button>
              </div>
            ) : null}
          </div>
        </SidebarHeader>
        <SidebarGroup className="py-2">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    to={selectedProject ? `/p/${selectedProject.id}` : `/`}
                    className={`${location.pathname === '/' || (selectedProject && location.pathname === `/p/${selectedProject.id}`) ? 'bg-accent' : ''}`}
                  >
                    <MessageCirclePlusIcon />
                    <span>New chat</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    to={
                      selectedProject
                        ? `/p/${selectedProject.id}/projects`
                        : '/projects'
                    }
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

        {/* Project Indicator */}
        <ChatSidebarActiveProject project={selectedProject} />
        <SidebarGroup className="pt-0 pb-8">
          {!isLoading ? (
            <SidebarGroupLabel>Recent chats</SidebarGroupLabel>
          ) : null}
          <SidebarGroupContent>
            <SidebarMenu>
              {isLoading ? null : recentChats?.rowCount === 0 ? (
                <SidebarMenuItem>
                  <div className="flex items-center gap-2 px-2 py-1 text-sm text-muted-foreground">
                    <span>No chats yet</span>
                  </div>
                </SidebarMenuItem>
              ) : (
                recentChats?.items?.map((chat) => (
                  <ChatSidebarItem
                    key={chat.id}
                    chat={chat}
                    selectedProject={selectedProject}
                    onSelect={setSelectedChat}
                    setIsGenerating={setIsGenerating}
                  />
                ))
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}
