import { FolderIcon, PenBoxIcon, SearchIcon, SquarePenIcon, X, CheckCircle, Edit } from 'lucide-react'
import { useState, useEffect } from 'react'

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
import { useChatContext, CHAT_STATE_ACTION } from '@/components/chat-provider/chat-provider'
import { requestGet, requestPut } from '@/lib/requestHelper'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ProjectsForm } from '@/components/projects/projects-form'
import { ProjectFormSchema } from '@/lib/zod/project-schema'

export function ChatSidebar() {
  const { state: sidebarState } = useSidebar()
  const location = useLocation()
  const { state: { sidebarChats, isSidebarLoading, currentProjectId }, dispatch } = useChatContext()
  const [selectedProject, setSelectedProject] = useState<{ id: string; name: string; description?: string; systemPrompt?: string } | null>(null)
  const [isLoadingProject, setIsLoadingProject] = useState(false)
  const [isEditingProject, setIsEditingProject] = useState(false)
  const [isPending, setIsPending] = useState(false)

  // Fetch project details when currentProjectId changes
  useEffect(() => {
    const fetchProjectDetails = async () => {
      if (!currentProjectId) {
        setSelectedProject(null)
        return
      }

      setIsLoadingProject(true)
      try {
        const response = await requestGet({
          path: '/projects',
          params: { projectId: currentProjectId }
        })
        if (response) {
          setSelectedProject(response)
        }
      } catch (error) {
        console.error('Error fetching project details:', error)
        setSelectedProject(null)
      } finally {
        setIsLoadingProject(false)
      }
    }

    fetchProjectDetails()
  }, [currentProjectId])

  const handleEditProject = async (data: ProjectFormSchema) => {
    if (!selectedProject) return

    setIsPending(true)
    try {
      const response = await requestPut({ 
        path: `/projects?projectId=${selectedProject.id}`, 
        data 
      })
      if (response) {
        setSelectedProject(response)
        setIsEditingProject(false)
      }
    } catch (error) {
      console.error('Failed to update project:', error)
    } finally {
      setIsPending(false)
    }
  }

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

        {/* Project Indicator */}
        {currentProjectId && (
          <SidebarGroup className="py-0">
            <SidebarGroupLabel>Active Project</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <div className="flex items-center justify-between px-2 py-1">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <CheckCircle className="w-4 h-4 text-primary flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        {isLoadingProject ? (
                          <span className="text-sm text-muted-foreground">Loading...</span>
                        ) : selectedProject ? (
                          <div className="flex flex-col">
                            <span className="text-sm font-medium truncate">
                              {selectedProject.name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">Project not found</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        title="Edit project"
                        onClick={() => setIsEditingProject(true)}
                      >
                        <Edit className="w-3 h-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => dispatch({ type: CHAT_STATE_ACTION.SET_CURRENT_PROJECT_ID, payload: undefined })}
                        className="h-6 w-6 p-0"
                        title="Deselect project"
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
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

      {/* Edit Project Dialog */}
      <Dialog open={isEditingProject} onOpenChange={setIsEditingProject}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
          </DialogHeader>
          {selectedProject && (
            <ProjectsForm
              onSubmit={handleEditProject}
              isPending={isPending}
              formData={{
                name: selectedProject.name,
                description: selectedProject.description || '',
                systemPrompt: selectedProject.systemPrompt || '',
              }}
              onCancel={() => setIsEditingProject(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </Sidebar>
  )
}
