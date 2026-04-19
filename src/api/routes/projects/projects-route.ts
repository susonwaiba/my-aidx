import { prisma } from '@/api/lib/prisma'
import { getCurrentUser } from '@/api/lib/auth'
import { projectFormSchema } from '@/lib/zod/project-schema'

export const projectsRoute = {
  async GET(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)
      const { searchParams } = new URL(req.url)
      const projectId = searchParams.get('projectId')

      if (projectId) {
        const project = await prisma.project.findUnique({
          where: { id: projectId, userId: currentUser.id },
        })
        if (!project) {
          return new Response(JSON.stringify({ error: 'Project not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        return new Response(JSON.stringify(project), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Return all projects for the user
      const projects = await prisma.project.findMany({
        where: {
          userId: currentUser.id,
          deletedAt: null,
        },
        orderBy: {
          createdAt: 'desc',
        },
      })
      return new Response(JSON.stringify(projects), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error fetching projects:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },

  async POST(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)
      const body = await req.json()
      const validatedBody = projectFormSchema.parse(body)

      const project = await prisma.project.create({
        data: {
          ...validatedBody,
          userId: currentUser.id,
        },
      })

      return new Response(JSON.stringify(project), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error creating project:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },

  async PUT(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)
      const { searchParams } = new URL(req.url)
      const projectId = searchParams.get('projectId')

      if (!projectId) {
        return new Response(
          JSON.stringify({ error: 'Project ID is required' }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      const body = await req.json()
      const validatedBody = projectFormSchema.parse(body)

      const project = await prisma.project.findUnique({
        where: { id: projectId, userId: currentUser.id },
      })

      if (!project) {
        return new Response(JSON.stringify({ error: 'Project not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const updatedProject = await prisma.project.update({
        where: { id: projectId },
        data: validatedBody,
      })

      return new Response(JSON.stringify(updatedProject), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error updating project:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },

  async DELETE(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)
      const { searchParams } = new URL(req.url)
      const projectId = searchParams.get('projectId')

      if (!projectId) {
        return new Response(
          JSON.stringify({ error: 'Project ID is required' }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      const project = await prisma.project.findUnique({
        where: { id: projectId, userId: currentUser.id },
      })

      if (!project) {
        return new Response(JSON.stringify({ error: 'Project not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Soft delete by setting deletedAt
      await prisma.project.update({
        where: { id: projectId },
        data: { deletedAt: new Date() },
      })

      return new Response(
        JSON.stringify({ message: 'Project deleted successfully' }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    } catch (error) {
      console.error('Error deleting project:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}
