import {
  getSidebarChatsMore,
  getSidebarSnapshot,
} from '@/api/services/chat.services'
import { getChatMessages } from '@/api/services/message.services'
import {
  getProject,
  scheduleProjectFileListSyncAfterFetch,
} from '@/api/services/project.services'
import { setupDockerContainerForProject } from '@/api/lib/docker'
import { ProjectType } from '@/lib/project-type'
import { WEBSOCKET_EVENTS } from '../websocket-events'
import type {
  FetchProjectPayload,
  FetchSidebarChatsPayload,
  FetchSidebarChatsMorePayload,
  FetchChatMessagesPayload,
} from '../websocket-types'
import { replayMessageForUserChat } from '../websocket-helpers'
import type { WebSocketHandlerDeps } from '../websocket-handler-deps'

function scheduleFileListSyncWithNotify(
  deps: WebSocketHandlerDeps,
  projectId: string,
  userId: string | undefined
): void {
  scheduleProjectFileListSyncAfterFetch({
    projectId,
    userId,
    onSynced: ({ projectId: pid, fileList }) => {
      deps.send({
        type: WEBSOCKET_EVENTS.PROJECT_FILE_LIST_UPDATED,
        payload: { projectId: pid, fileList },
      })
    },
  })
}

export async function handleFetchProject(
  deps: WebSocketHandlerDeps,
  payload: FetchProjectPayload
): Promise<void> {
  if (!payload.id) {
    return
  }

  const project = await getProject({ id: payload.id })

  deps.send({
    type: WEBSOCKET_EVENTS.PROJECT,
    payload: project,
  })

  const userId = deps.getUserId()
  if (userId && project?.type === ProjectType.DOCKER_CONTAINER_NEXTJS) {
    setupDockerContainerForProject({
      userId,
      projectId: payload.id,
      onMessage: async (message) => {
        deps.send({
          type: WEBSOCKET_EVENTS.TOAST_NOTIFICATION,
          payload: message,
        })
      },
    })
  }
}

export async function handleFetchSidebarChatsMore(
  deps: WebSocketHandlerDeps,
  payload: FetchSidebarChatsMorePayload
): Promise<void> {
  const userId = deps.getUserId()
  if (!userId) {
    return
  }

  const requestId =
    typeof payload.requestId === 'string' ? payload.requestId : ''
  if (!requestId) {
    return
  }

  const skip = Number.isFinite(payload.skip) ? Math.max(0, payload.skip) : 0
  const limit = Number.isFinite(payload.limit)
    ? Math.max(1, payload.limit)
    : 10
  const projectId =
    payload.projectId === null || payload.projectId === undefined
      ? null
      : typeof payload.projectId === 'string'
        ? payload.projectId
        : null

  const { items, rowCount } = await getSidebarChatsMore(userId, {
    projectId,
    skip,
    take: limit,
  })

  deps.send({
    type: WEBSOCKET_EVENTS.SIDEBAR_CHATS_MORE,
    payload: {
      requestId,
      projectId,
      items,
      rowCount,
      skip,
    },
  })
}

export async function handleFetchSidebarChats(
  deps: WebSocketHandlerDeps,
  payload: FetchSidebarChatsPayload
): Promise<void> {
  if (payload.projectId) {
    await handleFetchProject(deps, { id: payload.projectId })
  }

  const userId = deps.getUserId()
  if (!userId) {
    return
  }

  const sidebarData = await getSidebarSnapshot(userId)
  deps.send({
    type: WEBSOCKET_EVENTS.SIDEBAR_CHATS,
    payload: sidebarData,
  })

  if (payload.projectId) {
    scheduleFileListSyncWithNotify(
      deps,
      payload.projectId,
      userId ?? undefined
    )
  }
}

export async function handleFetchChatMessages(
  deps: WebSocketHandlerDeps,
  payload: FetchChatMessagesPayload
): Promise<void> {
  if (!payload.chatId) {
    deps.send({
      type: WEBSOCKET_EVENTS.ERROR,
      payload: { message: 'ChatId not found' },
    })
    return
  }

  // Send persisted messages first, then replay any in-flight generation. If replay
  // is sent before CHAT_MESSAGES, the client replaces the list with DB rows where
  // the assistant row is still empty (chunks are not written until stream end), which
  // wipes merged stream content when switching back to the chat.
  const messages = await getChatMessages(payload)
  deps.send({
    type: WEBSOCKET_EVENTS.CHAT_MESSAGES,
    payload: messages,
  })

  const userId = deps.getUserId()
  if (userId) {
    const replay = replayMessageForUserChat(userId, payload.chatId)
    if (replay) {
      deps.send(replay)
    }
  }

  if (payload.projectId) {
    scheduleFileListSyncWithNotify(
      deps,
      payload.projectId,
      userId ?? undefined
    )
  }
}
