import { getRecentChats } from '@/api/services/chat.services'
import { getChatMessages } from '@/api/services/message.services'
import { getProject } from '@/api/services/project.services'
import { setupDockerContainerForProject } from '@/api/lib/docker'
import { ProjectType } from '@/lib/project-type'
import { WEBSOCKET_EVENTS } from '../websocket-events'
import type {
  FetchProjectPayload,
  FetchRecentChatsPayload,
  FetchChatMessagesPayload,
} from '../websocket-types'
import { replayMessageForUserChat } from '../websocket-helpers'
import type { WebSocketHandlerDeps } from '../websocket-handler-deps'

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

export async function handleFetchRecentChats(
  deps: WebSocketHandlerDeps,
  payload: FetchRecentChatsPayload
): Promise<void> {
  if (payload.projectId) {
    await handleFetchProject(deps, { id: payload.projectId })
  }

  const chats = await getRecentChats(payload)
  deps.send({
    type: WEBSOCKET_EVENTS.RECENT_CHATS,
    payload: chats,
  })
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

  const userId = deps.getUserId()
  if (userId) {
    const replay = replayMessageForUserChat(userId, payload.chatId)
    if (replay) {
      deps.send(replay)
    }
  }

  const messages = await getChatMessages(payload)
  deps.send({
    type: WEBSOCKET_EVENTS.CHAT_MESSAGES,
    payload: messages,
  })
}
