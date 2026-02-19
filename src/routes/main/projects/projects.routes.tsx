import { ProjectsPage } from '@/routes/main/projects/projects.page'
import { AnyRoute, createRoute } from '@tanstack/react-router'

export function getProjectsRoutes(route: AnyRoute): AnyRoute[] {
  return [
    createRoute({
      getParentRoute: () => route,
      path: '/projects',
      component: ProjectsPage,
    }),
  ]
}
