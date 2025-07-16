import { useState, useEffect } from 'react'
import { ProjectsList } from '@/components/projects/projects-list'
import { ProjectFormSchema } from '@/lib/zod/project-schema'
import { requestGet, requestPost, requestPut, requestDelete } from '@/lib/requestHelper'

interface Project {
  id: string
  name: string
  description?: string
  systemPrompt?: string
  createdAt: string
  updatedAt: string
}

export function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>(undefined)
  const [isPending, setIsPending] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  // Fetch projects on component mount
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const response = await requestGet({ path: '/projects' })
        if (response && response?.length) {
          setProjects(response)
        }
      } catch (error) {
        console.error('Failed to fetch projects:', error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchProjects()
  }, [])

  const handleCreateProject = async (data: ProjectFormSchema) => {
    setIsPending(true)
    try {
      const response = await requestPost({ 
        path: '/projects', 
        data 
      })
      if (response) {
        setProjects(prev => [response, ...prev])
      }
    } catch (error) {
      console.error('Failed to create project:', error)
    } finally {
      setIsPending(false)
    }
  }

  const handleEditProject = async (id: string, data: ProjectFormSchema) => {
    setIsPending(true)
    try {
      const response = await requestPut({ 
        path: `/projects?projectId=${id}`, 
        data 
      })
      if (response) {
        setProjects(prev => prev.map(project => 
          project.id === id ? response : project
        ))
      }
    } catch (error) {
      console.error('Failed to update project:', error)
    } finally {
      setIsPending(false)
    }
  }

  const handleDeleteProject = async (id: string) => {
    setIsPending(true)
    try {
      const response = await requestDelete({ 
        path: `/projects?projectId=${id}` 
      })
      if (response) {
        setProjects(prev => prev.filter(project => project.id !== id))
        if (selectedProjectId === id) {
          setSelectedProjectId(undefined)
        }
      }
    } catch (error) {
      console.error('Failed to delete project:', error)
    } finally {
      setIsPending(false)
    }
  }

  const handleSelectProject = (projectId: string | null) => {
    setSelectedProjectId(projectId || undefined)
    // TODO: Update global state or context with selected project
    console.log('Selected project:', projectId)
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

  return (
    <div className="container mx-auto py-6 px-4">
      <ProjectsList
        projects={projects}
        selectedProjectId={selectedProjectId}
        onCreate={handleCreateProject}
        onEdit={handleEditProject}
        onDelete={handleDeleteProject}
        onSelectProject={handleSelectProject}
        isPending={isPending}
      />
    </div>
  )
}
