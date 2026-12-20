import { AdminPage } from '@/routes/main/admin/admin.page'
import { AnyRoute, createRoute } from '@tanstack/react-router'

export function getAdminRoutes(route: AnyRoute): AnyRoute[] {
  return [
    createRoute({
      getParentRoute: () => route,
      path: '/admin',
      component: AdminPage,
    }),
    createRoute({
      getParentRoute: () => route,
      path: '/admin/$tab',
      component: AdminPage,
    }),
  ]
}
