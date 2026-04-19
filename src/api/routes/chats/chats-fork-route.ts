import { prisma } from '@/api/lib/prisma'
import { getCurrentUser } from '@/api/lib/auth'

export const chatsForkRoute = {
  async POST(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)
      const { chatId, messageId, projectId } = await req.json()

      // Verify the original chat exists and belongs to the user
      const originalChat = await prisma.chat.findUnique({
        where: { id: chatId, userId: currentUser.id },
        include: { Message: true },
      })

      if (!originalChat) {
        return new Response(JSON.stringify({ error: 'Chat not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Find the message to fork from
      const forkMessage = originalChat.Message.find(
        (msg) => msg.id === messageId
      )
      if (!forkMessage) {
        return new Response(JSON.stringify({ error: 'Message not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const parentHarness = originalChat.codeHarness ?? 'claude'
      const harnessForkParentSessionId =
        parentHarness === 'claude' && originalChat.harnessSessionId
          ? originalChat.harnessSessionId
          : null

      // Create a new chat as a fork
      const forkedChat = await prisma.chat.create({
        data: {
          userId: currentUser.id,
          title: `${originalChat.title} (Fork)`,
          projectId: projectId || originalChat.projectId,
          parentChatId: chatId,
          forkMessageId: messageId,
          codeHarness: originalChat.codeHarness,
          harnessForkParentSessionId,
        },
      })

      // Copy messages up to the fork point
      const messagesToCopy = originalChat.Message.filter((msg) => {
        const messageIndex = originalChat.Message.findIndex(
          (m) => m.id === msg.id
        )
        const forkMessageIndex = originalChat.Message.findIndex(
          (m) => m.id === messageId
        )
        return messageIndex <= forkMessageIndex
      })

      // Copy messages to the new chat
      for (const message of messagesToCopy) {
        await prisma.message.create({
          data: {
            userId: currentUser.id,
            projectId: forkedChat.projectId,
            chatId: forkedChat.id,
            content: message.content,
            role: message.role,
            model: message.model,
            rawResponseJson: message.rawResponseJson,
            rawToolCallJson: message.rawToolCallJson,
            tokenUsage: message.tokenUsage,
          },
        })
      }

      return new Response(JSON.stringify(forkedChat), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error creating fork:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },

  async GET(req: Request & { params: { chatId: string } }) {
    const params = req.params
    const chatId = params.chatId

    try {
      const currentUser = await getCurrentUser(req)

      // Verify the chat exists and belongs to the user
      const chat = await prisma.chat.findUnique({
        where: { id: chatId, userId: currentUser.id },
      })

      if (!chat) {
        return new Response(JSON.stringify({ error: 'Chat not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      // Get all forks of this chat
      const forks = await prisma.chat.findMany({
        where: {
          parentChatId: chat.parentChatId,
          userId: currentUser.id,
        },
        orderBy: {
          createdAt: 'desc',
        },
      })

      return new Response(JSON.stringify(forks), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('Error fetching forks:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}
