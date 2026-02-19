import { AccountPage } from '@/routes/main/account/account.page'
import { AnyRoute, createRoute } from '@tanstack/react-router'

export function getAccountRoutes(route: AnyRoute): AnyRoute[] {
  return [
    createRoute({
      getParentRoute: () => route,
      path: '/account',
      component: AccountPage,
    }),
    createRoute({
      getParentRoute: () => route,
      path: '/account/$tab',
      component: AccountPage,
    }),
  ]
}
