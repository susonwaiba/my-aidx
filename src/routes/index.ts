import { RootLayout } from '@/components/layouts/root-layout'
import { queryClient } from '@/lib/tanstack-query'
import { NotFoundPage } from '@/pages/not-found-page/not-found-page'
import { getMainRoutes } from '@/routes/main.routes'
import { QueryClient } from '@tanstack/react-query'
import { AnyRoute, createRootRoute, createRouter } from '@tanstack/react-router'

export function getRootRoute(): AnyRoute {
  const root = createRootRoute<MyRouterContext>({
    component: RootLayout,
    notFoundComponent: NotFoundPage,
  })
  root.addChildren([...getMainRoutes(root)])
  return root
}

export interface MyRouterContext {
  queryClient: QueryClient
}

const routeTree = getRootRoute()
export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  // Since we're using React Query, we don't want loader calls to ever be stale
  // This will ensure that the loader is always called when the route is preloaded or visited
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
  context: {
    queryClient,
  },
})
