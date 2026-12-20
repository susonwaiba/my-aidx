import { WEBSOCKET_EVENTS } from '../websocket-events'
import type {
  WebSocketMessage,
  ChatMessage,
  CancelMessage,
  FetchProjectPayload,
  FetchSidebarChatsPayload,
  FetchSidebarChatsMorePayload,
  FetchChatMessagesPayload,
  RegenerateMessagePayload,
  EditMessagePayload,
  ForkChatPayload,
  LikeMessagePayload,
  EditChatTitlePayload,
  DeleteChatPayload,
} from '../websocket-types'
import type { WebSocketHandlerDeps } from '../websocket-handler-deps'
import {
  handleFetchProject,
  handleFetchSidebarChats,
  handleFetchSidebarChatsMore,
  handleFetchChatMessages,
} from './fetch-handlers'
import {
  handleChatMessage,
  handleRegenerateMessage,
  handleCancelGeneration,
} from './chat-generation-handlers'
import {
  handleEditMessage,
  handleForkChat,
  handleLikeMessage,
  handleEditChatTitle,
  handleDeleteChat,
} from './message-mutation-handlers'
import { handleFetchConfig } from './model-handlers'

export async function dispatchWebSocketMessage(
  deps: WebSocketHandlerDeps,
  data: WebSocketMessage
): Promise<void> {
  switch (data.type) {
    case WEBSOCKET_EVENTS.FETCH_PROJECT: {
      await handleFetchProject(deps, data.payload as FetchProjectPayload)
      return
    }
    case WEBSOCKET_EVENTS.FETCH_SIDEBAR_CHATS: {
      await handleFetchSidebarChats(
        deps,
        data.payload as FetchSidebarChatsPayload
      )
      return
    }
    case WEBSOCKET_EVENTS.FETCH_SIDEBAR_CHATS_MORE: {
      await handleFetchSidebarChatsMore(
        deps,
        data.payload as FetchSidebarChatsMorePayload
      )
      return
    }
    case WEBSOCKET_EVENTS.FETCH_CHAT_MESSAGES: {
      await handleFetchChatMessages(
        deps,
        data.payload as FetchChatMessagesPayload
      )
      return
    }
    case WEBSOCKET_EVENTS.CHAT_MESSAGE: {
      await handleChatMessage(deps, data.payload as ChatMessage)
      return
    }
    case WEBSOCKET_EVENTS.CANCEL_GENERATION: {
      await handleCancelGeneration(deps, data.payload as CancelMessage)
      return
    }
    case WEBSOCKET_EVENTS.REGENERATE_MESSAGE: {
      await handleRegenerateMessage(
        deps,
        data.payload as RegenerateMessagePayload
      )
      return
    }
    case WEBSOCKET_EVENTS.FORK_CHAT: {
      await handleForkChat(deps, data.payload as ForkChatPayload)
      return
    }
    case WEBSOCKET_EVENTS.EDIT_MESSAGE: {
      await handleEditMessage(deps, data.payload as EditMessagePayload)
      return
    }
    case WEBSOCKET_EVENTS.LIKE_MESSAGE: {
      await handleLikeMessage(deps, data.payload as LikeMessagePayload)
      return
    }
    case WEBSOCKET_EVENTS.EDIT_CHAT_TITLE: {
      await handleEditChatTitle(deps, data.payload as EditChatTitlePayload)
      return
    }
    case WEBSOCKET_EVENTS.DELETE_CHAT: {
      await handleDeleteChat(deps, data.payload as DeleteChatPayload)
      return
    }
    case WEBSOCKET_EVENTS.FETCH_CONFIG: {
      await handleFetchConfig(deps)
      return
    }
    default: {
      deps.send({
        type: WEBSOCKET_EVENTS.ERROR,
        payload: { message: 'Unknown message type' },
      })
    }
  }
}
