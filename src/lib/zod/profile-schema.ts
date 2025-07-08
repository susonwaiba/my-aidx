import { z } from 'zod'

export const profileFormSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email().readonly().optional(),
  role: z.string().readonly().optional(),
  createdAt: z.string().readonly().optional(),
})

export type ProfileFormSchema = z.infer<typeof profileFormSchema>
