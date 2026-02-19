import { ChatUi } from '@/components/chat-ui/chat-ui'
import { AnyRoute, createRoute } from '@tanstack/react-router'

export function getChatRoutes(route: AnyRoute): AnyRoute[] {
  return [
    createRoute({
      getParentRoute: () => route,
      path: '/',
      component: ChatPage,
    }),
    createRoute({
      getParentRoute: () => route,
      path: '/search',
      component: ChatPage,
    }),
    createRoute({
      getParentRoute: () => route,
      path: '/c/$id',
      component: ChatPage,
    }),
    createRoute({
      getParentRoute: () => route,
      path: '/p/$pid',
      component: ChatPage,
    }),
    createRoute({
      getParentRoute: () => route,
      path: '/p/$pid/c/$id',
      component: ChatPage,
    }),
  ]
}

export function ChatPage() {
  return <ChatUi />
}
