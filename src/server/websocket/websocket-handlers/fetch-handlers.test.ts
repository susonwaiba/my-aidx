import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('@/api/services/message.services', () => ({
  getChatMessages: vi.fn(),
}))
vi.mock('@/api/services/chat.services', () => ({
  getSidebarSnapshot: vi.fn(),
}))
vi.mock('@/api/services/project.services', () => ({
  getProject: vi.fn(),
  scheduleProjectFileListSyncAfterFetch: vi.fn(),
}))
vi.mock('@/api/lib/docker', () => ({
  setupDockerContainerForProject: vi.fn(),
}))

import type { Message } from '@generated/prisma'
import { handleFetchChatMessages } from './fetch-handlers'
import { WEBSOCKET_EVENTS } from '../websocket-events'
import type { WebSocketMessage } from '../websocket-types'
import type { WebSocketHandlerDeps } from '../websocket-handler-deps'
import {
  getOrCreateUserSession,
  removeUserSession,
} from '../websocket-sessions'

import { getChatMessages } from '@/api/services/message.services'
import { scheduleProjectFileListSyncAfterFetch } from '@/api/services/project.services'

const mockedGetChatMessages = vi.mocked(getChatMessages)
const mockedScheduleProjectFileListSyncAfterFetch = vi.mocked(
  scheduleProjectFileListSyncAfterFetch
)

describe('handleFetchChatMessages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGetChatMessages.mockResolvedValue({
      items: [],
      rowCount: 0,
    })
    mockedScheduleProjectFileListSyncAfterFetch.mockImplementation(() => {})
  })

  afterEach(() => {
    removeUserSession('user-1')
  })

  it('sends CHAT_MESSAGES before stream replay when a generation is active', async () => {
    const assistantId = 'assistant-msg-1'
    const session = getOrCreateUserSession('user-1')
    session.generationStates['chat-1'] = {
      chatId: 'chat-1',
      userId: 'user-1',
      messageId: assistantId,
      message: {
        id: assistantId,
        content: '',
        role: 'assistant',
      } as Message,
      chunks: [
        {
          type: WEBSOCKET_EVENTS.MESSAGE_STREAM,
          payload: {
            id: assistantId,
            responseJson: { content: 'partial ' },
          },
        },
        {
          type: WEBSOCKET_EVENTS.MESSAGE_STREAM,
          payload: {
            id: assistantId,
            responseJson: { content: 'text' },
          },
        },
      ],
    }

    const sent: WebSocketMessage[] = []
    const deps: WebSocketHandlerDeps = {
      ws: {} as WebSocketHandlerDeps['ws'],
      getUserId: () => 'user-1',
      setUserId: () => {},
      send: (m) => {
        sent.push(m)
      },
      pushGenerationChunk: () => {},
    }

    await handleFetchChatMessages(deps, { chatId: 'chat-1' })

    expect(sent).toHaveLength(2)
    expect(sent[0]?.type).toBe(WEBSOCKET_EVENTS.CHAT_MESSAGES)
    expect(sent[1]?.type).toBe(WEBSOCKET_EVENTS.MESSAGE_STREAM_START)
  })

  it('only sends CHAT_MESSAGES when there is no active generation', async () => {
    const sent: WebSocketMessage[] = []
    const deps: WebSocketHandlerDeps = {
      ws: {} as WebSocketHandlerDeps['ws'],
      getUserId: () => 'user-1',
      setUserId: () => {},
      send: (m) => {
        sent.push(m)
      },
      pushGenerationChunk: () => {},
    }

    await handleFetchChatMessages(deps, { chatId: 'chat-1' })

    expect(sent).toHaveLength(1)
    expect(sent[0]?.type).toBe(WEBSOCKET_EVENTS.CHAT_MESSAGES)
  })

  it('schedules file list sync when projectId is present', async () => {
    const sent: WebSocketMessage[] = []
    const deps: WebSocketHandlerDeps = {
      ws: {} as WebSocketHandlerDeps['ws'],
      getUserId: () => 'user-1',
      setUserId: () => {},
      send: (m) => {
        sent.push(m)
      },
      pushGenerationChunk: () => {},
    }

    await handleFetchChatMessages(deps, {
      chatId: 'chat-1',
      projectId: 'proj-1',
    })

    expect(mockedScheduleProjectFileListSyncAfterFetch).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 'proj-1',
        userId: 'user-1',
      })
    )
    expect(
      mockedScheduleProjectFileListSyncAfterFetch.mock.calls[0]?.[0]?.onSynced
    ).toEqual(expect.any(Function))
  })
})
