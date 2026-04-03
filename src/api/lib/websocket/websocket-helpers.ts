import { mergeMessageWithData } from '@/lib/chat-helper'
import type { WebSocketMessage } from './websocket-types'
import type { ActiveGenerationState } from './websocket-sessions'

export function replayActiveGeneration(
  state: ActiveGenerationState
): WebSocketMessage | null {
  if (!state) return null

  const baseMessage = state.message as unknown as Record<string, unknown>

  let mergedMessage: Record<string, unknown> = {
    ...baseMessage,
    MessageTool: baseMessage['MessageTool'] ?? [],
  }

  for (const chunk of state.chunks) {
    mergedMessage = mergeMessageWithData(
      mergedMessage as Parameters<typeof mergeMessageWithData>[0],
      chunk.payload as Record<string, unknown>
    )
  }

  return {
    type: 'message_stream_start',
    payload: mergedMessage,
  }
}
