import { mergeMessageWithData } from '@/lib/chat-helper'
import type { Message, MessageTool } from '@generated/prisma'
import { WEBSOCKET_EVENTS } from './websocket-events'
import type { WebSocketMessage } from './websocket-types'
import {
  getActiveGenerationState,
  type ActiveGenerationState,
} from './websocket-sessions'

export function mergeActiveGenerationToStreamMessage(
  state: ActiveGenerationState
): WebSocketMessage {
  const snapshot = state.message as Message & { MessageTool?: MessageTool[] }
  let merged: Message & { MessageTool?: MessageTool[] } = {
    ...snapshot,
    MessageTool: snapshot.MessageTool ?? [],
  }
  for (const chunk of state.chunks) {
    merged = mergeMessageWithData(
      merged,
      chunk.payload as Record<string, unknown>
    )
  }
  return {
    type: WEBSOCKET_EVENTS.MESSAGE_STREAM_START,
    payload: merged,
  }
}

export function replayMessageForUserChat(
  userId: string,
  chatId: string
): WebSocketMessage | null {
  const state = getActiveGenerationState(userId, chatId)
  if (!state) {
    return null
  }
  return mergeActiveGenerationToStreamMessage(state)
}
