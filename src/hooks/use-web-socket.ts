import { useEffect, useRef, useCallback, useState } from 'react'

export interface WebSocketMessage {
  type: string
  payload: any
}

export interface ChatMessage {
  message: string
  model?: string
  chatId?: string
  projectId?: string
  token?: string
  config: Record<string, any>
}

export interface UseWebSocketOptions {
  onMessage?: (message: WebSocketMessage) => void
  onError?: (error: Event) => void
  onClose?: () => void
  onOpen?: () => void
}

const NEXT_PUBLIC_BASE_URL = process.env.NEXT_PUBLIC_BASE_URL
const NEXT_PUBLIC_APP_KEY = process.env.NEXT_PUBLIC_APP_KEY

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const wsRef = useRef<WebSocket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [isConnecting, setIsConnecting] = useState(false)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const reconnectAttemptsRef = useRef(0)
  const maxReconnectAttempts = 5

  const onMessageRef = useRef<UseWebSocketOptions['onMessage']>(null)
  const onErrorRef = useRef<UseWebSocketOptions['onError']>(null)
  const onCloseRef = useRef<UseWebSocketOptions['onClose']>(null)
  const onOpenRef = useRef<UseWebSocketOptions['onOpen']>(null)

  useEffect(() => {
    onMessageRef.current = options.onMessage
    onErrorRef.current = options.onError
    onCloseRef.current = options.onClose
    onOpenRef.current = options.onOpen
  }, [options.onMessage, options.onError, options.onClose, options.onOpen])

  const connect = useCallback(async () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return
    }

    setIsConnecting(true)

    try {
      const getSessionToken = () => {
        const cookies = document.cookie.split(';')
        const sessionCookie = cookies.find((cookie) =>
          cookie.trim().startsWith(`${NEXT_PUBLIC_APP_KEY}_session_token=`)
        )
        return sessionCookie ? sessionCookie.split('=')[1] : null
      }

      const token = getSessionToken()

      const wsUrl = NEXT_PUBLIC_BASE_URL + '/ws?token=' + token

      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        setIsConnected(true)
        setIsConnecting(false)
        reconnectAttemptsRef.current = 0
        onOpenRef.current?.()
      }

      ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data)
          onMessageRef.current?.(message)
        } catch (error) {
          console.error('Error parsing WebSocket message:', error)
        }
      }

      ws.onclose = (event) => {
        setIsConnected(false)
        setIsConnecting(false)
        onCloseRef.current?.()

        // Attempt to reconnect if not a normal closure
        if (
          event.code !== 1000 &&
          reconnectAttemptsRef.current < maxReconnectAttempts
        ) {
          reconnectAttemptsRef.current++
          const delay = Math.min(
            1000 * Math.pow(2, reconnectAttemptsRef.current),
            10000
          )

          reconnectTimeoutRef.current = setTimeout(() => {
            console.log(
              `Attempting to reconnect (${reconnectAttemptsRef.current}/${maxReconnectAttempts})`
            )
            connect()
          }, delay)
        }
      }

      ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        setIsConnecting(false)
        onErrorRef.current?.(error)
      }
    } catch (error) {
      console.error('Error creating WebSocket connection:', error)
      setIsConnecting(false)
    }
  }, [])

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
      reconnectTimeoutRef.current = null
    }

    if (wsRef.current) {
      wsRef.current.close(1000, 'Disconnected by user')
      wsRef.current = null
    }

    setIsConnected(false)
    setIsConnecting(false)
    reconnectAttemptsRef.current = 0
  }, [])

  const sendMessage = useCallback((message: WebSocketMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message))
      return true
    }
    return false
  }, [])

  const sendChatMessage = useCallback(
    (payload: ChatMessage) => {
      return sendMessage({
        type: 'chat_message',
        payload,
      })
    },
    [sendMessage]
  )

  const cancelGeneration = useCallback(
    (chatId: string) => {
      return sendMessage({
        type: 'cancel_generation',
        payload: { chatId },
      })
    },
    [sendMessage]
  )

  useEffect(() => {
    return () => {
      disconnect()
    }
  }, [disconnect])

  return {
    isConnected,
    isConnecting,
    connect,
    disconnect,
    sendMessage,
    sendChatMessage,
    cancelGeneration,
  }
}
