import { GuestLayout } from '@/components/layouts/guest-layout'
import { ChatLayout } from '@/components/chat-layout/chat-layout'
import { AnyRoute, createRoute } from '@tanstack/react-router'
import { getLoginRoutes } from '@/routes/main/login.routes'
import { getChatRoutes } from '@/routes/main/chat.routes'
import { getAccountRoutes } from '@/routes/main/account/account.routes'
import { getProjectsRoutes } from '@/routes/main/projects/projects.routes'
import { getAdminRoutes } from '@/routes/main/admin/admin.routes'

export function getMainRoutes(route: AnyRoute): AnyRoute[] {
  const chatLayout = createRoute({
    getParentRoute: () => route,
    id: 'chat-layout',
    component: ChatLayout,
  })
  chatLayout.addChildren([
    ...getChatRoutes(chatLayout),
    ...getAccountRoutes(chatLayout),
    ...getProjectsRoutes(chatLayout),
    ...getAdminRoutes(chatLayout),
  ])

  const guestLayout = createRoute({
    getParentRoute: () => route,
    id: 'guest-layout',
    component: GuestLayout,
  })
  guestLayout.addChildren([...getLoginRoutes(guestLayout)])

  return [chatLayout, guestLayout]
}
