import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Edit,
  Trash2,
  Trash2Icon,
  Plus,
  Check,
  MessageCirclePlusIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { ProjectsForm } from './projects-form'
import { ProjectFormSchema } from '@/lib/zod/project-schema'
import { ProjectType } from '@/lib/project-type'
import { formatDateTime } from '@/lib/formatters'

interface Project {
  id: string
  name: string
  type?: ProjectType
  projectPath?: string
  description?: string
  systemPrompt?: string
  enableFileAgentsMd?: boolean
  createdAt: string
  updatedAt: string
}

interface ProjectsListProps {
  projects: Project[]
  onEdit: (id: string, data: ProjectFormSchema) => void
  onDelete: (id: string) => void
  onCreate: (data: ProjectFormSchema) => void
  isPending?: boolean
}

export function ProjectsList({
  projects,
  onEdit,
  onDelete,
  onCreate,
  isPending = false,
}: ProjectsListProps) {
  const { selectedProject } = useChatSidebarContext()
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  const [showCreateDialog, setShowCreateDialog] = useState(false)

  const handleEdit = (data: ProjectFormSchema) => {
    if (editingProject) {
      onEdit(editingProject.id, data)
      setEditingProject(null)
    }
  }

  const handleCreate = (data: ProjectFormSchema) => {
    onCreate(data)
    setShowCreateDialog(false)
  }

  const handleDelete = () => {
    if (deletingProject) {
      onDelete(deletingProject.id)
      setDeletingProject(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Projects</h2>
        <Button onClick={() => setShowCreateDialog(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Create Project
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {/* Project Cards */}
        {projects.map((project) => (
          <Card
            key={project.id}
            className={`transition-all hover:shadow-md relative ${
              selectedProject?.id === project.id ? 'ring-2 ring-primary' : ''
            }`}
          >
            {selectedProject?.id === project.id && (
              <div className="absolute -top-2 -right-2 z-10">
                <Check className="w-5 h-5 text-primary bg-background rounded-full p-0.5" />
              </div>
            )}
            <CardHeader>
              <div className="flex-1">
                <CardTitle className="text-lg">{project.name}</CardTitle>
                <div className="flex flex-col justify-center gap-2 mt-2">
                  <Badge
                    variant={
                      project.type === ProjectType.DOCKER_CONTAINER_NEXTJS
                        ? 'default'
                        : 'outline'
                    }
                  >
                    {project.type}
                  </Badge>
                  <Badge variant="secondary">
                    Created: {formatDateTime(project.createdAt)}
                  </Badge>
                  {project.updatedAt !== project.createdAt && (
                    <Badge variant="outline">
                      Updated: {formatDateTime(project.updatedAt)}
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            {project.description || project.systemPrompt ? (
              <CardContent>
                {project.description && (
                  <p className="text-muted-foreground mb-2">
                    {project.description}
                  </p>
                )}
                {project.systemPrompt && (
                  <div className="text-xs text-muted-foreground">
                    <span className="font-medium">System Prompt:</span>
                    <p className="mt-1 line-clamp-2">{project.systemPrompt}</p>
                  </div>
                )}
              </CardContent>
            ) : null}
            <div className="flex items-center gap-4 px-6">
              <div className="grow">
                <Button variant="outline" asChild>
                  <Link to={`/p/${project.id}`}>
                    <MessageCirclePlusIcon />
                    New chat
                  </Link>
                </Button>
              </div>
              <div
                className="flex items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingProject(project)}
                >
                  <Edit className="w-4 h-4" />
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeletingProject(project)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {projects.length === 0 && (
        <div className="px-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <p className="text-muted-foreground mb-4">No projects found</p>
              <Button onClick={() => setShowCreateDialog(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create your first project
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-4xl p-0 gap-0">
          <DialogHeader className="px-6 py-4">
            <DialogTitle>Create New Project</DialogTitle>
            <DialogDescription>
              Set up a new project with your preferred configuration.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="px-6 pb-6">
              <ProjectsForm
                onSubmit={handleCreate}
                isPending={isPending}
                showButtons={false}
              />
            </div>
          </ScrollArea>
          <DialogFooter className="mx-0 mb-0">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit" form="projects-form" disabled={isPending}>
              {isPending ? 'Saving...' : 'Create Project'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog
        open={!!editingProject}
        onOpenChange={() => setEditingProject(null)}
      >
        <DialogContent className="sm:max-w-4xl p-0 gap-0">
          <DialogHeader className="px-6 py-4">
            <DialogTitle>Edit Project</DialogTitle>
            <DialogDescription>
              Make changes to your project settings.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="px-6 pb-6">
              {editingProject && (
                <ProjectsForm
                  onSubmit={handleEdit}
                  isPending={isPending}
                  formData={{
                    name: editingProject.name,
                    description: editingProject.description || '',
                    systemPrompt: editingProject.systemPrompt || '',
                    type: editingProject.type ?? ProjectType.DEFAULT,
                    projectPath: editingProject.projectPath,
                    enableFileAgentsMd:
                      editingProject.enableFileAgentsMd ?? false,
                  }}
                  showButtons={false}
                />
              )}
            </div>
          </ScrollArea>
          <DialogFooter className="mx-0 mb-0">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit" form="projects-form" disabled={isPending}>
              {isPending ? 'Saving...' : 'Update Project'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deletingProject}
        onOpenChange={() => setDeletingProject(null)}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive">
              <Trash2Icon />
            </AlertDialogMedia>
            <AlertDialogTitle>Delete project?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{deletingProject?.name}". This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="outline">Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
