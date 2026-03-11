import { db } from '@/api/lib/db'
import { getCurrentUser } from '@/api/lib/auth'

export const messagesRoute = {
  async DELETE(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)
      const { searchParams } = new URL(req.url)
      const messageId = searchParams.get('messageId')

      if (!messageId) {
        return new Response(
          JSON.stringify({ error: 'Message ID is required' }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      // Find the message and verify it belongs to the user
      const message = await db.message.findUnique({
        where: { id: messageId },
        include: { Chat: true },
      })

      if (!message) {
        return new Response(JSON.stringify({ error: 'Message not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Verify the message belongs to the current user
      if (message.userId !== currentUser.id) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Soft delete the message by setting deletedAt
      await db.message.update({
        where: { id: messageId },
        data: { deletedAt: new Date() },
      })

      return new Response(
        JSON.stringify({ message: 'Message deleted successfully' }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    } catch (error) {
      console.error('Error deleting message:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}

