import {
  FolderIcon,
  PenBoxIcon,
  SearchIcon,
  SquarePenIcon,
  X,
  CheckCircle,
  Edit,
  EllipsisIcon,
  TrashIcon,
  ArchiveIcon,
  PencilIcon,
  DownloadIcon,
} from 'lucide-react'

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
import { Spinner } from '@/components/ui/spinner'
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DropdownMenu as DropdownMenuPrimitive } from 'radix-ui'
import { formatShortestDate } from '@/lib/formatters'
import { useChatSessionContext } from '@/context/chat-session'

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
                    <PenBoxIcon className="w-4 h-4" />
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
                    <SquarePenIcon />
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
        {selectedProject ? (
          <SidebarGroup className="py-0">
            <SidebarGroupLabel>Active project</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <div className="flex items-center justify-between pl-2 py-1">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <CheckCircle className="w-4 h-4 text-primary flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        {selectedProject ? (
                          <div className="flex flex-col">
                            <span className="text-sm font-medium truncate">
                              {selectedProject.name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            Project not found
                          </span>
                        )}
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
                        <Link to={`/p/${selectedProject.id}/edit`}>
                          <Edit className="w-3 h-3" />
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
                          <X className="w-3 h-3" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
        <SidebarGroup className="pt-0 pb-8">
          <SidebarGroupLabel>Recent chats</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {isLoading ? (
                <SidebarMenuItem>
                  <div className="flex items-center justify-center">
                    <Spinner />
                  </div>
                </SidebarMenuItem>
              ) : recentChats?.rowCount === 0 ? (
                <SidebarMenuItem>
                  <div className="flex items-center gap-2 px-2 py-1 text-sm text-muted-foreground">
                    <span>No chats yet</span>
                  </div>
                </SidebarMenuItem>
              ) : (
                recentChats?.items?.map((chat) => (
                  <SidebarMenuItem key={chat.id}>
                    <SidebarMenuButton asChild>
                      <div
                        className={`group/sidebar-chat-item gap-0 !p-0 ${location.pathname === `/c/${chat.id}` || (selectedProject && location.pathname === `/p/${selectedProject.id}/c/${chat.id}`) ? 'bg-accent' : ''}`}
                      >
                        <Link
                          className="grow line-clamp-1 text-ellipsis py-1 pl-3 pr-2"
                          to={
                            selectedProject
                              ? `/p/${selectedProject.id}/c/${chat.id}`
                              : `/c/${chat.id}`
                          }
                          onClick={() => {
                            setSelectedChat(chat)
                            setIsGenerating(!!chat.isGenerating)
                          }}
                        >
                          {chat.title}
                        </Link>
                        <div className="pr-2">
                          {chat.isGenerating ? (
                            <Spinner />
                          ) : (
                            <>
                              <div>
                                <DropdownMenu modal={false}>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      className="border-none bg-transparent dark:bg-transparent cursor-pointer size-6 flex items-center outline-0"
                                      title="More"
                                    >
                                      {location.pathname === `/c/${chat.id}` ||
                                      (selectedProject &&
                                        location.pathname ===
                                          `/p/${selectedProject.id}/c/${chat.id}`) ? (
                                        <>
                                          <div className="px-1">
                                            <EllipsisIcon className="size-4" />
                                          </div>
                                        </>
                                      ) : (
                                        <>
                                          <div className="flex items-center justify-center size-6 group-hover/sidebar-chat-item:hidden group-focus/sidebar-chat-item:hidden group-active/sidebar-chat-item:hidden">
                                            <span className="text-xs text-foreground/50">
                                              {formatShortestDate(
                                                chat.updatedAt
                                              )}
                                            </span>
                                          </div>
                                          <div className="hidden group-hover/sidebar-chat-item:block group-focus/sidebar-chat-item:block group-active/sidebar-chat-item:block px-1">
                                            <EllipsisIcon className="size-4" />
                                          </div>
                                        </>
                                      )}
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuPrimitive.Content
                                    className="w-40 z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
                                    // side="right"
                                    align="start"
                                    sideOffset={4}
                                    data-slot="dropdown-menu-content"
                                  >
                                    <DropdownMenuGroup>
                                      <DropdownMenuSub>
                                        <DropdownMenuSubTrigger>
                                          <DownloadIcon />
                                          Download
                                        </DropdownMenuSubTrigger>
                                        <DropdownMenuPortal>
                                          <DropdownMenuSubContent>
                                            <DropdownMenuItem>
                                              Export chat (.json)
                                            </DropdownMenuItem>
                                            <DropdownMenuItem>
                                              Export text (.txt)
                                            </DropdownMenuItem>
                                          </DropdownMenuSubContent>
                                        </DropdownMenuPortal>
                                      </DropdownMenuSub>
                                      <DropdownMenuItem>
                                        <PencilIcon />
                                        <span>Edit</span>
                                      </DropdownMenuItem>
                                      <DropdownMenuItem>
                                        <ArchiveIcon />
                                        <span>Archive</span>
                                      </DropdownMenuItem>
                                      <DropdownMenuItem variant="destructive">
                                        <TrashIcon />
                                        <span>Delete</span>
                                      </DropdownMenuItem>
                                    </DropdownMenuGroup>
                                  </DropdownMenuPrimitive.Content>
                                </DropdownMenu>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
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
