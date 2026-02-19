import {
  FolderIcon,
  PenBoxIcon,
  SearchIcon,
  SquarePenIcon,
  X,
  CheckCircle,
  Edit,
} from 'lucide-react'
import { useState } from 'react'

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
import {
  useChatContext,
  CHAT_STATE_ACTION,
} from '@/components/chat-provider/chat-provider'
import { useGenericGet, useUpdateProject } from '@/lib/query-hooks'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ProjectsForm } from '@/components/projects/projects-form'
import { ProjectFormSchema } from '@/lib/zod/project-schema'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { useChatSessionContext } from '@/context/chat-session'

export function ChatSidebar() {
  const { isLoading, recentChats, selectedProject } = useChatSidebarContext()
  const { setSelectedChat } = useChatSessionContext()
  const { state: sidebarState } = useSidebar()
  console.log(' - loaded -> chat sidebar', recentChats)
  // const location = useLocation()
  // const {
  //   state: { sidebarChats, isSidebarLoading, currentProjectId },
  //   dispatch,
  // } = useChatContext()
  // const [isEditingProject, setIsEditingProject] = useState(false)
  //
  // // React Query hooks
  // const { data: selectedProject, isLoading: isLoadingProject } = useGenericGet(
  //   ['project', currentProjectId || ''],
  //   '/projects',
  //   currentProjectId ? { projectId: currentProjectId } : undefined
  // )
  // const updateProjectMutation = useUpdateProject()
  //
  // const handleEditProject = async (data: ProjectFormSchema) => {
  //   if (!selectedProject) return
  //
  //   try {
  //     await updateProjectMutation.mutateAsync({ id: selectedProject.id, data })
  //     setIsEditingProject(false)
  //   } catch (error) {
  //     console.error('Failed to update project:', error)
  //   }
  // }

  return (
    <Sidebar>
      <SidebarContent className="gap-0 relative" style={{ minHeight: '100vh' }}>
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

        {/* Project Indicator */}
        {selectedProject ? (
          <SidebarGroup className="py-0">
            <SidebarGroupLabel>Active Project</SidebarGroupLabel>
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
                      {/* <Button */}
                      {/*   variant="ghost" */}
                      {/*   size="sm" */}
                      {/*   className="h-6 w-6 p-0" */}
                      {/*   title="Edit project" */}
                      {/*   onClick={() => setIsEditingProject(true)} */}
                      {/* > */}
                      {/*   <Edit className="w-3 h-3" /> */}
                      {/* </Button> */}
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
        <SidebarGroup className="py-0">
          <SidebarGroupLabel>Chats</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {isLoading ? (
                <SidebarMenuItem>
                  <div className="flex items-center gap-2 px-2 py-1 text-sm text-muted-foreground">
                    <span>Loading chats...</span>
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
                      <Link
                        to={
                          selectedProject
                            ? `/p/${selectedProject.id}/c/${chat.id}`
                            : `/c/${chat.id}`
                        }
                        className={`${location.pathname === `/c/${chat.id}` || (selectedProject && location.pathname === `/p/${selectedProject.id}/c/${chat.id}`) ? 'bg-accent' : ''}`}
                        onClick={() => {
                          setSelectedChat(chat)
                        }}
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

      {/* Edit Project Dialog */}
      {/* <Dialog open={isEditingProject} onOpenChange={setIsEditingProject}> */}
      {/*   <DialogContent className="max-w-2xl"> */}
      {/*     <DialogHeader> */}
      {/*       <DialogTitle>Edit Project</DialogTitle> */}
      {/*     </DialogHeader> */}
      {/*     {selectedProject && ( */}
      {/*       <ProjectsForm */}
      {/*         onSubmit={handleEditProject} */}
      {/*         isPending={updateProjectMutation.isPending} */}
      {/*         formData={{ */}
      {/*           name: selectedProject.name, */}
      {/*           description: selectedProject.description || '', */}
      {/*           systemPrompt: selectedProject.systemPrompt || '', */}
      {/*         }} */}
      {/*         onCancel={() => setIsEditingProject(false)} */}
      {/*       /> */}
      {/*     )} */}
      {/*   </DialogContent> */}
      {/* </Dialog> */}
    </Sidebar>
  )
}
