// WebSocket Event Constants
// Shared between server (backend) and client (frontend)

export const WEBSOCKET_EVENTS = {
  // Client -> Server messages
  FETCH_PROJECT: 'fetch_project',
  FETCH_SIDEBAR_CHATS: 'fetch_sidebar_chats',
  FETCH_SIDEBAR_CHATS_MORE: 'fetch_sidebar_chats_more',
  FETCH_CHAT_MESSAGES: 'fetch_chat_messages',
  CHAT_MESSAGE: 'chat_message',
  CANCEL_GENERATION: 'cancel_generation',
  REGENERATE_MESSAGE: 'regenerate_message',
  FORK_CHAT: 'fork_chat',
  EDIT_MESSAGE: 'edit_message',
  LIKE_MESSAGE: 'like_message',
  EDIT_CHAT_TITLE: 'edit_chat_title',
  DELETE_CHAT: 'delete_chat',

  // Server -> Client messages
  CONNECTED: 'connected',
  AUTHENTICATED: 'authenticated',
  ERROR: 'error',
  PROJECT: 'project',
  PROJECT_FILE_LIST_UPDATED: 'project_file_list_updated',
  TOAST_NOTIFICATION: 'toast_notification',
  SIDEBAR_CHATS: 'sidebar_chats',
  SIDEBAR_CHATS_MORE: 'sidebar_chats_more',
  CHAT_MESSAGES: 'chat_messages',
  USER_MESSAGE: 'user_message',
  NEW_CHAT_START: 'new_chat_start',
  UPDATE_CHAT: 'update_chat',
  MESSAGE_STREAM_START: 'message_stream_start',
  MESSAGE_STREAM: 'message_stream',
  MESSAGE_CHUNK: 'message_chunk',
  TOOL_MESSAGE: 'tool_message',
  MESSAGE_STREAM_END: 'message_stream_end',
  END: 'end',
  MESSAGE_LIKE_UPDATED: 'message_like_updated',
  MESSAGE_EDITED: 'message_edited',
  FORK_CHAT_CREATED: 'fork_chat_created',
  CANCELLED: 'cancelled',
  CHAT_TITLE_UPDATED: 'chat_title_updated',
  CHAT_DELETED: 'chat_deleted',
} as const

export type WebSocketClientEvent =
  (typeof WEBSOCKET_EVENTS)[keyof typeof WEBSOCKET_EVENTS]

export const WEBSOCKET_CLIENT_EVENTS = {
  [WEBSOCKET_EVENTS.CONNECTED]: 'connected',
  [WEBSOCKET_EVENTS.AUTHENTICATED]: 'authenticated',
  [WEBSOCKET_EVENTS.ERROR]: 'error',
  [WEBSOCKET_EVENTS.PROJECT]: 'project',
  [WEBSOCKET_EVENTS.PROJECT_FILE_LIST_UPDATED]: 'project_file_list_updated',
  [WEBSOCKET_EVENTS.TOAST_NOTIFICATION]: 'toast_notification',
  [WEBSOCKET_EVENTS.SIDEBAR_CHATS]: 'sidebar_chats',
  [WEBSOCKET_EVENTS.SIDEBAR_CHATS_MORE]: 'sidebar_chats_more',
  [WEBSOCKET_EVENTS.CHAT_MESSAGES]: 'chat_messages',
  [WEBSOCKET_EVENTS.USER_MESSAGE]: 'user_message',
  [WEBSOCKET_EVENTS.NEW_CHAT_START]: 'new_chat_start',
  [WEBSOCKET_EVENTS.UPDATE_CHAT]: 'update_chat',
  [WEBSOCKET_EVENTS.MESSAGE_STREAM_START]: 'message_stream_start',
  [WEBSOCKET_EVENTS.MESSAGE_CHUNK]: 'message_chunk',
  [WEBSOCKET_EVENTS.TOOL_MESSAGE]: 'tool_message',
  [WEBSOCKET_EVENTS.MESSAGE_STREAM_END]: 'message_stream_end',
  [WEBSOCKET_EVENTS.END]: 'end',
  [WEBSOCKET_EVENTS.MESSAGE_LIKE_UPDATED]: 'message_like_updated',
  [WEBSOCKET_EVENTS.MESSAGE_EDITED]: 'message_edited',
  [WEBSOCKET_EVENTS.FORK_CHAT_CREATED]: 'fork_chat_created',
  [WEBSOCKET_EVENTS.CANCELLED]: 'cancelled',
  [WEBSOCKET_EVENTS.CHAT_TITLE_UPDATED]: 'chat_title_updated',
  [WEBSOCKET_EVENTS.CHAT_DELETED]: 'chat_deleted',
} as const

export const WEBSOCKET_SERVER_EVENTS = {
  [WEBSOCKET_EVENTS.FETCH_PROJECT]: 'fetch_project',
  [WEBSOCKET_EVENTS.FETCH_SIDEBAR_CHATS]: 'fetch_sidebar_chats',
  [WEBSOCKET_EVENTS.FETCH_SIDEBAR_CHATS_MORE]: 'fetch_sidebar_chats_more',
  [WEBSOCKET_EVENTS.FETCH_CHAT_MESSAGES]: 'fetch_chat_messages',
  [WEBSOCKET_EVENTS.CHAT_MESSAGE]: 'chat_message',
  [WEBSOCKET_EVENTS.CANCEL_GENERATION]: 'cancel_generation',
  [WEBSOCKET_EVENTS.REGENERATE_MESSAGE]: 'regenerate_message',
  [WEBSOCKET_EVENTS.FORK_CHAT]: 'fork_chat',
  [WEBSOCKET_EVENTS.EDIT_MESSAGE]: 'edit_message',
  [WEBSOCKET_EVENTS.LIKE_MESSAGE]: 'like_message',
  [WEBSOCKET_EVENTS.EDIT_CHAT_TITLE]: 'edit_chat_title',
  [WEBSOCKET_EVENTS.DELETE_CHAT]: 'delete_chat',
} as const
