import { prisma } from '@/api/lib/prisma'
import { getCurrentUser } from '@/api/lib/auth'
import { promptFormSchema } from '@/lib/zod/prompt-schema'

export const promptsRoute = {
  async GET(req: Request) {
    try {
      const currentUser = getCurrentUser(req)
      const { searchParams } = new URL(req.url)
      const promptId = searchParams.get('promptId')

      if (promptId) {
        const prompt = await prisma.prompt.findUnique({
          where: { id: promptId, userId: currentUser.id },
        })
        if (!prompt) {
          return new Response(JSON.stringify({ error: 'Prompt not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        return new Response(JSON.stringify(prompt), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Return all prompts for the user
      const prompts = await prisma.prompt.findMany({
        where: { userId: currentUser.id },
        orderBy: {
          createdAt: 'desc',
        },
      })
      return new Response(JSON.stringify(prompts), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error fetching prompts:', error)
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
      const validatedBody = promptFormSchema.parse(body)

      const prompt = await prisma.prompt.create({
        data: {
          userId: currentUser.id,
          title: validatedBody.title,
          content: validatedBody.content,
        },
      })

      return new Response(JSON.stringify(prompt), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error creating prompt:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },

  async PUT(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)
      const body = await req.json()
      const { id, ...data } = body
      const validatedData = promptFormSchema.parse(data)

      const prompt = await prisma.prompt.findUnique({
        where: { id, userId: currentUser.id },
      })

      if (!prompt) {
        return new Response(JSON.stringify({ error: 'Prompt not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const updatedPrompt = await prisma.prompt.update({
        where: { id },
        data: validatedData,
      })

      return new Response(JSON.stringify(updatedPrompt), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error updating prompt:', error)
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
      const promptId = searchParams.get('promptId')

      if (!promptId) {
        return new Response(JSON.stringify({ error: 'Prompt ID is required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const prompt = await prisma.prompt.findUnique({
        where: { id: promptId, userId: currentUser.id },
      })

      if (!prompt) {
        return new Response(JSON.stringify({ error: 'Prompt not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      await prisma.prompt.delete({
        where: { id: promptId },
      })

      return new Response(JSON.stringify({ message: 'Prompt deleted successfully' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error deleting prompt:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
} 
