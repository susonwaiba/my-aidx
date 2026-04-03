/**
 * Mirrors `ProjectType` in prisma/schema.prisma. Use this in client/shared code —
 * do not import `@generated/prisma` in bundles that run in the browser.
 */
export const ProjectType = {
  DEFAULT: 'DEFAULT',
  DOCKER_CONTAINER_NEXTJS: 'DOCKER_CONTAINER_NEXTJS',
  LOCAL: 'LOCAL',
  CODE: 'CODE',
} as const

export type ProjectType = (typeof ProjectType)[keyof typeof ProjectType]
