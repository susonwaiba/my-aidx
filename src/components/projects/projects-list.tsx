import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Edit, Trash2, Plus, Check } from 'lucide-react'
import { useState, useEffect } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ProjectsForm } from './projects-form'
import { ProjectFormSchema } from '@/lib/zod/project-schema'

interface Project {
  id: string
  name: string
  description?: string
  systemPrompt?: string
  createdAt: string
  updatedAt: string
}

interface ProjectsListProps {
  projects: Project[]
  selectedProjectId?: string
  onEdit: (id: string, data: ProjectFormSchema) => void
  onDelete: (id: string) => void
  onCreate: (data: ProjectFormSchema) => void
  onSelectProject: (projectId: string | null) => void
  isPending?: boolean
  editProjectId?: string | null
}

export function ProjectsList({
  projects,
  selectedProjectId,
  onEdit,
  onDelete,
  onCreate,
  onSelectProject,
  isPending = false,
  editProjectId,
}: ProjectsListProps) {
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  const [showCreateDialog, setShowCreateDialog] = useState(false)

  // Auto-open edit modal when editProjectId is provided
  useEffect(() => {
    console.log('ProjectsList - Auto-edit effect:', {
      editProjectId,
      projectsCount: projects.length,
      projects: projects.map(p => ({ id: p.id, name: p.name }))
    })
    
    if (editProjectId && projects.length > 0) {
      const projectToEdit = projects.find(project => project.id === editProjectId)
      console.log('ProjectsList - Found project to edit:', projectToEdit)
      if (projectToEdit) {
        setEditingProject(projectToEdit)
      }
    }
  }, [editProjectId, projects])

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

  const handleSelectProject = (projectId: string | null) => {
    onSelectProject(projectId)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString()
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 px-4">
        {/* No Project Option */}
        <Card 
          className={`cursor-pointer transition-all hover:shadow-md relative ${
            !selectedProjectId ? 'ring-2 ring-primary' : ''
          }`}
          onClick={() => handleSelectProject(null)}
        >
          {!selectedProjectId && (
            <div className="absolute -top-2 -right-2 z-10">
              <Check className="w-5 h-5 text-primary bg-background rounded-full p-0.5" />
            </div>
          )}
          <CardHeader>
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <CardTitle className="text-lg">
                  No Project
                </CardTitle>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant="secondary">Deselect active project</Badge>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Work without an active project context
            </p>
          </CardContent>
        </Card>

        {/* Project Cards */}
        {projects.map((project) => (
          <Card 
            key={project.id}
            className={`cursor-pointer transition-all hover:shadow-md relative ${
              selectedProjectId === project.id ? 'ring-2 ring-primary' : ''
            }`}
            onClick={() => handleSelectProject(project.id)}
          >
            {selectedProjectId === project.id && (
              <div className="absolute -top-2 -right-2 z-10">
                <Check className="w-5 h-5 text-primary bg-background rounded-full p-0.5" />
              </div>
            )}
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <CardTitle className="text-lg">
                    {project.name}
                  </CardTitle>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge variant="secondary">
                      Created: {formatDate(project.createdAt)}
                    </Badge>
                    {project.updatedAt !== project.createdAt && (
                      <Badge variant="outline">
                        Updated: {formatDate(project.updatedAt)}
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingProject(project)}
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDeletingProject(project)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {project.description && (
                <p className="text-muted-foreground mb-2">
                  {project.description}
                </p>
              )}
              {project.systemPrompt && (
                <div className="text-xs text-muted-foreground">
                  <span className="font-medium">System Prompt:</span>
                  <p className="mt-1 line-clamp-2">
                    {project.systemPrompt}
                  </p>
                </div>
              )}
            </CardContent>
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
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Project</DialogTitle>
          </DialogHeader>
          <ProjectsForm
            onSubmit={handleCreate}
            isPending={isPending}
            onCancel={() => setShowCreateDialog(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editingProject} onOpenChange={() => setEditingProject(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
          </DialogHeader>
          {editingProject && (
            <ProjectsForm
              onSubmit={handleEdit}
              isPending={isPending}
              formData={{
                name: editingProject.name,
                description: editingProject.description || '',
                systemPrompt: editingProject.systemPrompt || '',
              }}
              onCancel={() => setEditingProject(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingProject} onOpenChange={() => setDeletingProject(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingProject?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
} 