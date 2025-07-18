# WebSocket Implementation for Real-time Chat

This document describes the WebSocket implementation that replaces the Server-Sent Events (SSE) for real-time chat functionality.

## Overview

The WebSocket implementation provides:
- Real-time bidirectional communication
- Automatic reconnection with exponential backoff
- Authentication via session tokens
- Message streaming for AI responses
- Generation cancellation support

## Architecture

### Backend Components

1. **WebSocket Manager** (`src/api/lib/websocket/websocket-manager.ts`)
   - Handles WebSocket connections and message routing
   - Manages authentication and session tracking
   - Integrates with AI completion and tool calling
   - Supports generation cancellation

2. **Server Integration** (`src/index.tsx`)
   - WebSocket upgrade handling at `/ws/chat` endpoint
   - Automatic connection management

### Frontend Components

1. **WebSocket Hook** (`src/hooks/useWebSocket.ts`)
   - React hook for WebSocket connection management
   - Automatic reconnection logic
   - Message sending utilities
   - Connection state management

2. **Chat Provider Integration** (`src/components/chat-provider/chat-provider.tsx`)
   - WebSocket message handling
   - Real-time message streaming
   - State synchronization

## Message Types

### Client to Server

```typescript
// Authentication
{
  type: 'authenticate',
  payload: { token: string }
}

// Chat message
{
  type: 'chat_message',
  payload: {
    message: string,
    model?: string,
    chatId?: string,
    projectId?: string
  }
}

// Cancel generation
{
  type: 'cancel_generation',
  payload: { sessionId: string }
}
```

### Server to Client

```typescript
// Connection status
{
  type: 'connected',
  payload: { message: string }
}

// Authentication result
{
  type: 'authenticated',
  payload: { userId: string }
}

// New chat created
{
  type: 'newChat',
  payload: { chat: Chat }
}

// Complete message
{
  type: 'message',
  payload: { message: Message }
}

// Streaming message content
{
  type: 'message_stream',
  payload: {
    message: Message,
    finish_reason: string | null
  }
}

// Generation end
{
  type: 'end',
  payload: {}
}

// Error
{
  type: 'error',
  payload: { message: string }
}

// Cancellation confirmation
{
  type: 'cancelled',
  payload: { sessionId: string }
}
```

## Usage

### Backend Setup

The WebSocket server is automatically set up in `src/index.tsx`:

```typescript
// WebSocket upgrade handler
fetch(req) {
  const url = new URL(req.url)
  
  // Handle WebSocket upgrade
  if (url.pathname === '/ws/chat') {
    const response = handleWebSocketUpgrade(req)
    if (response) {
      return response
    }
  }
  
  return undefined
}
```

### Frontend Usage

```typescript
import { useWebSocket } from '@/hooks/useWebSocket'

function ChatComponent() {
  const { connect, sendChatMessage, cancelGeneration } = useWebSocket({
    onMessage: (message) => {
      // Handle incoming messages
      switch (message.type) {
        case 'message_stream':
          // Update UI with streaming content
          break
        case 'end':
          // Handle generation completion
          break
      }
    }
  })

  const handleSendMessage = () => {
    sendChatMessage({
      message: 'Hello AI!',
      model: 'gpt-4',
      chatId: 'chat-123'
    })
  }

  const handleCancel = () => {
    cancelGeneration('session-123')
  }
}
```

## Authentication

The WebSocket implementation automatically handles authentication:

1. **Auto-authentication**: When a WebSocket connection is established, it automatically sends the session token from cookies
2. **Session validation**: The server validates the token and associates the connection with the user
3. **Connection tracking**: Active connections are tracked by user ID for potential future features

## Reconnection Logic

The WebSocket hook includes automatic reconnection:

- **Exponential backoff**: Reconnection attempts use exponential backoff (1s, 2s, 4s, 8s, 10s max)
- **Maximum attempts**: Limited to 5 reconnection attempts
- **Graceful handling**: Proper cleanup on component unmount

## Error Handling

- **Connection errors**: Logged and trigger reconnection attempts
- **Message parsing errors**: Gracefully handled with error logging
- **Authentication failures**: Reported to the client
- **Generation errors**: Properly propagated to the UI

## Migration from SSE

The WebSocket implementation replaces the previous SSE approach:

### Benefits
- **Bidirectional communication**: Can send messages from server to client without polling
- **Better error handling**: More reliable connection management
- **Reduced overhead**: Single persistent connection vs multiple HTTP requests
- **Real-time features**: Easier to implement features like typing indicators, presence, etc.

### Changes Required
1. **Frontend**: Updated chat provider to use WebSocket instead of fetch with streaming
2. **Backend**: Added WebSocket manager and removed SSE streaming from chat route
3. **Authentication**: Integrated session-based authentication
4. **Cancellation**: Updated to use WebSocket messages instead of HTTP DELETE

## Testing

To test the WebSocket implementation:

1. **Connection**: Check browser dev tools for WebSocket connection
2. **Authentication**: Verify authentication messages in WebSocket traffic
3. **Message sending**: Send a chat message and verify streaming responses
4. **Cancellation**: Test the stop generation functionality
5. **Reconnection**: Disconnect network and verify automatic reconnection

## Future Enhancements

Potential improvements:
- **Typing indicators**: Real-time typing status
- **User presence**: Show when users are online
- **Message reactions**: Real-time reactions and responses
- **File uploads**: Direct file transfer via WebSocket
- **Voice messages**: Audio streaming support 