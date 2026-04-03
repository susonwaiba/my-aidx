import { ProjectType } from '@/lib/project-type'
import { z } from 'zod'

export const projectFormSchema = z
  .object({
    name: z
      .string()
      .min(1, 'Name is required')
      .max(100, 'Name must be less than 100 characters'),
    projectPath: z
      .string()
      .max(500, 'Project path must be less than 500 characters')
      .optional(),
    description: z
      .string()
      .max(500, 'Description must be less than 500 characters')
      .optional(),
    systemPrompt: z
      .string()
      .max(10000, 'System prompt must be less than 10000 characters')
      .optional(),
    type: z.nativeEnum(ProjectType).optional(),
  })
  .refine(
    (data) => {
      // projectPath is required only for LOCAL and CODE projects
      if (
        (data.type === ProjectType.LOCAL || data.type === ProjectType.CODE) &&
        !data.projectPath
      ) {
        return false
      }
      return true
    },
    {
      message: 'Project path is required for local/code projects',
      path: ['projectPath'],
    }
  )

export type ProjectFormSchema = z.infer<typeof projectFormSchema>
