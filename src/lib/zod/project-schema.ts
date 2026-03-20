import { ProjectType } from '@/lib/project-type'
import { z } from 'zod'

export const projectFormSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name must be less than 100 characters'),
  description: z.string().max(500, 'Description must be less than 500 characters').optional(),
  systemPrompt: z.string().max(10000, 'System prompt must be less than 10000 characters').optional(),
  type: z.nativeEnum(ProjectType).optional(),
})

export type ProjectFormSchema = z.infer<typeof projectFormSchema> 