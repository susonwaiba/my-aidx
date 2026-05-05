import { ChatHeader } from '@/components/chat-layout/chat-header'
import { ProjectsForm } from '@/components/projects/projects-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { useUpdateProject } from '@/lib/query-hooks'
import { ProjectFormSchema } from '@/lib/zod/project-schema'
import { ProjectType } from '@/lib/project-type'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Link } from '@tanstack/react-router'
import { MessageCirclePlusIcon } from 'lucide-react'

export function ProjectEditPage() {
  const { selectedProject, setSelectedProject } = useChatSidebarContext()
  const updateProjectMutation = useUpdateProject()

  const handleEdit = async (data: ProjectFormSchema) => {
    if (selectedProject?.id) {
      try {
        const res = await updateProjectMutation.mutateAsync({
          id: selectedProject.id,
          data,
        })
        if (res?.id) {
          setSelectedProject(res)
          toast.success('Project updated successfully!')
        }
      } catch (error: any) {
        toast.error('Failed to update project: ' + error?.message)
      }
    }
  }

  return (
    <div className="px-4">
      <ChatHeader title="Edit" />
      <div className="space-y-6 w-full max-w-4xl mx-auto">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">{selectedProject?.name}</h2>
          <Button variant="outline" title="New chat in project" asChild>
            <Link to={`/p/${selectedProject?.id}`}>
              <MessageCirclePlusIcon />
              New chat in project
            </Link>
          </Button>
        </div>

        <div className="mb-6">
          {selectedProject?.id && (
            <Card>
              <CardHeader>
                <CardTitle>Edit project</CardTitle>
              </CardHeader>
              <CardContent>
                <ProjectsForm
                  onSubmit={handleEdit}
                  isPending={updateProjectMutation.isPending}
                  formData={{
                    name: selectedProject?.name ?? '',
                    description: selectedProject?.description ?? '',
                    systemPrompt: selectedProject?.systemPrompt ?? '',
                    type: selectedProject?.type ?? ProjectType.DEFAULT,
                    projectPath: selectedProject?.projectPath ?? undefined,
                    enableFileAgentsMd:
                      selectedProject?.enableFileAgentsMd ?? false,
                  }}
                  buttonsWrapperClassName="justify-end"
                />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
