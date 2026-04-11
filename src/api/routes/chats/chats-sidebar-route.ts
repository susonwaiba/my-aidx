import { getCurrentUser } from '@/api/lib/auth'
import {
  getSidebarSnapshot,
  SIDEBAR_CHATS_PER_BUCKET,
  SIDEBAR_UI_PAGE_SIZE,
} from '@/api/services/chat.services'

export const chatsSidebarRoute = {
  async GET(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)
      const { searchParams } = new URL(req.url)
      const bucketRaw = searchParams.get('chatsPerBucket')
      const uiRaw = searchParams.get('uiPageSize')
      const bucketParsed = bucketRaw ? Number.parseInt(bucketRaw, 10) : undefined
      const uiParsed = uiRaw ? Number.parseInt(uiRaw, 10) : undefined
      const chatsPerBucket = Number.isFinite(bucketParsed)
        ? Math.min(20, Math.max(1, bucketParsed as number))
        : SIDEBAR_CHATS_PER_BUCKET
      const uiPageSize = Number.isFinite(uiParsed)
        ? Math.min(20, Math.max(1, uiParsed as number))
        : SIDEBAR_UI_PAGE_SIZE

      const snapshot = await getSidebarSnapshot(currentUser.id, {
        chatsPerBucket,
        uiPageSize,
      })
      return Response.json(snapshot)
    } catch (error) {
      console.error('Error fetching chat sidebar:', error)
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}
