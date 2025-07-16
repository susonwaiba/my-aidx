import { z } from 'zod'

export const settingsFormSchema = z.object({
  // Notification settings
  emailNotifications: z.boolean(),
  pushNotifications: z.boolean(),
  marketingEmails: z.boolean(),
  
  // Privacy settings
  profileVisibility: z.enum(['public', 'private', 'friends']),
  showOnlineStatus: z.boolean(),
  allowMessages: z.boolean(),
  
  // Appearance settings
  theme: z.enum(['light', 'dark', 'system']),
  language: z.enum(['en', 'es', 'fr', 'de']),
  
  // Account settings
  twoFactorAuth: z.boolean(),
  sessionTimeout: z.number().min(5).max(480),
})

export type SettingsFormSchema = z.infer<typeof settingsFormSchema> 