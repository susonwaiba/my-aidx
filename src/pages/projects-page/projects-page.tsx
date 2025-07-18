import { ProjectsList } from '@/components/projects/projects-list'
import { ProjectFormSchema } from '@/lib/zod/project-schema'
import { useProjects, useCreateProject, useUpdateProject, useDeleteProject } from '@/lib/query-hooks'
import { useChatContext, CHAT_STATE_ACTION } from '@/components/chat-provider/chat-provider'
import { useSearch } from '@tanstack/react-router'

export function ProjectsPage() {
  const { state, dispatch } = useChatContext()
  const selectedProjectId = state.currentProjectId
  const search = useSearch({ strict: false })
  const editProjectId = search.edit

  // React Query hooks
  const { data: projects = [], isLoading, error } = useProjects()
  const createProjectMutation = useCreateProject()
  const updateProjectMutation = useUpdateProject()
  const deleteProjectMutation = useDeleteProject()

  const handleCreateProject = async (data: ProjectFormSchema) => {
    try {
      await createProjectMutation.mutateAsync(data)
    } catch (error) {
      console.error('Failed to create project:', error)
    }
  }

  const handleEditProject = async (id: string, data: ProjectFormSchema) => {
    try {
      await updateProjectMutation.mutateAsync({ id, data })
    } catch (error) {
      console.error('Failed to update project:', error)
    }
  }

  const handleDeleteProject = async (id: string) => {
    try {
      await deleteProjectMutation.mutateAsync(id)
      if (selectedProjectId === id) {
        dispatch({ type: CHAT_STATE_ACTION.SET_CURRENT_PROJECT_ID, payload: undefined })
      }
    } catch (error) {
      console.error('Failed to delete project:', error)
    }
  }

  const handleSelectProject = (projectId: string | null) => {
    dispatch({ type: CHAT_STATE_ACTION.SET_CURRENT_PROJECT_ID, payload: projectId || undefined })
  }

  if (isLoading) {
    return (
      <div className="container mx-auto py-6 px-4">
        <div className="flex items-center justify-center py-12">
          <div className="text-muted-foreground">Loading projects...</div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container mx-auto py-6 px-4">
        <div className="flex items-center justify-center py-12">
          <div className="text-red-500">Error loading projects: {error.message}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-6 px-4">
      <ProjectsList
        projects={projects}
        selectedProjectId={selectedProjectId}
        onCreate={handleCreateProject}
        onEdit={handleEditProject}
        onDelete={handleDeleteProject}
        onSelectProject={handleSelectProject}
        isPending={createProjectMutation.isPending || updateProjectMutation.isPending || deleteProjectMutation.isPending}
        editProjectId={editProjectId}
      />
    </div>
  )
}
