import { createRootRoute, createRootRouteWithContext, createRoute, createRouter } from '@tanstack/react-router'
import { ChatPage } from '@/pages/chat-page/chat-page'
import { NotFoundPage } from '@/pages/not-found-page/not-found-page'
import { LoginPage } from '@/pages/login-page/login-page'
import { ChatLayout } from '@/components/chat-layout/chat-layout'
import { GuestLayout } from '@/components/guest-layout/guest-layout'
import { AccountPage } from '@/pages/account-page/account-page'
import { ProjectsPage } from '@/pages/projects-page/projects-page'
import { RootLayout } from '@/components/root-layout/root-layout'
import { QueryClient } from '@tanstack/react-query'
import { queryClient } from '@/lib/tanstack-query'

export interface MyRouterContext {
  queryClient: QueryClient
}

const rootRoute = createRootRoute<MyRouterContext>({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
})

// Chat layout route
const chatLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'chat-layout',
  component: ChatLayout,
})

// Guest layout route
const guestLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'guest-layout',
  component: GuestLayout,
})

// Chat routes
const indexRoute = createRoute({
  getParentRoute: () => chatLayoutRoute,
  path: '/',
  component: ChatPage,
})

const searchRoute = createRoute({
  getParentRoute: () => chatLayoutRoute,
  path: '/search',
  component: ChatPage,
})

const chatRoute = createRoute({
  getParentRoute: () => chatLayoutRoute,
  path: '/c/$id',
  component: ChatPage,
})

const projectChatRoute = createRoute({
  getParentRoute: () => chatLayoutRoute,
  path: '/p/$pid/c/$id',
  component: ChatPage,
})

// Account routes
const accountRoute = createRoute({
  getParentRoute: () => chatLayoutRoute,
  path: '/account',
  component: AccountPage,
})

const accountTabRoute = createRoute({
  getParentRoute: () => chatLayoutRoute,
  path: '/account/$tab',
  component: AccountPage,
})

// Projects route
const projectsRoute = createRoute({
  getParentRoute: () => chatLayoutRoute,
  path: '/projects',
  component: ProjectsPage,
})

// Guest routes
const loginRoute = createRoute({
  getParentRoute: () => guestLayoutRoute,
  path: '/login',
  component: LoginPage,
})

// Create the route tree
const routeTree = rootRoute.addChildren([
  chatLayoutRoute.addChildren([
    indexRoute,
    searchRoute,
    chatRoute,
    projectChatRoute,
    accountRoute,
    accountTabRoute,
    projectsRoute,
  ]),
  guestLayoutRoute.addChildren([
    loginRoute,
  ]),
])

// Create the router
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
