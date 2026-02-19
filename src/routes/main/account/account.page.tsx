import { useAuth } from '@/auth-provider'
import { ProfileForm } from '@/components/profile/profile-form'
import { SettingsForm } from '@/components/settings/settings-form'
import { PromptsList } from '@/components/prompts/prompts-list'
import {
  usePrompts,
  useCreatePrompt,
  useUpdatePrompt,
  useDeletePrompt,
  useUpdateProfile,
  useUpdateSettings,
} from '@/lib/query-hooks'
import { ProfileFormSchema } from '@/lib/zod/profile-schema'
import { SettingsFormSchema } from '@/lib/zod/settings-schema'
import { PromptFormSchema } from '@/lib/zod/prompt-schema'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTransition } from 'react'
import { useParams, useNavigate, Navigate } from '@tanstack/react-router'

export function AccountPage() {
  const [isPending, startTransition] = useTransition()
  const { tab } = useParams({ strict: false })
  const navigate = useNavigate()
  const {
    currentUser,
    isPending: isPendingUser,
    refreshCurrentUser,
  } = useAuth()

  // React Query hooks
  const { data: prompts = [], isLoading: isLoadingPrompts } = usePrompts()
  const createPromptMutation = useCreatePrompt()
  const updatePromptMutation = useUpdatePrompt()
  const deletePromptMutation = useDeletePrompt()
  const updateProfileMutation = useUpdateProfile()
  const updateSettingsMutation = useUpdateSettings()

  // Validate tab parameter and redirect if invalid
  if (tab && !['profile', 'settings', 'prompts'].includes(tab)) {
    return <Navigate to="/account/profile" replace />
  }

  // Default to profile if no tab is specified
  const activeTab = tab || 'profile'

  // Format the user data for the profile form
  const profileFormData: ProfileFormSchema = {
    firstName: currentUser?.firstName || '',
    lastName: currentUser?.lastName || '',
    email: currentUser?.email || '',
    role: currentUser?.roles?.join(', ') || 'USER',
    createdAt: currentUser?.createdAt
      ? new Date(currentUser.createdAt).toLocaleDateString()
      : '',
  }

  // Mock settings data - in a real app, this would come from an API
  const settingsFormData: SettingsFormSchema = {
    emailNotifications: true,
    pushNotifications: true,
    marketingEmails: false,
    profileVisibility: 'public',
    showOnlineStatus: true,
    allowMessages: true,
    theme: 'system',
    language: 'en',
    twoFactorAuth: false,
    sessionTimeout: 30,
  }

  const onProfileSubmit = async (data: ProfileFormSchema) => {
    startTransition(async () => {
      try {
        await updateProfileMutation.mutateAsync({
          firstName: data.firstName,
          lastName: data.lastName,
        })
        await refreshCurrentUser()
      } catch (error) {
        console.error('Failed to update profile:', error)
      }
    })
  }

  const onSettingsSubmit = async (data: SettingsFormSchema) => {
    startTransition(async () => {
      try {
        await updateSettingsMutation.mutateAsync(data)
      } catch (error) {
        console.error('Failed to update settings:', error)
      }
    })
  }

  const onCreatePrompt = async (data: PromptFormSchema) => {
    startTransition(async () => {
      try {
        await createPromptMutation.mutateAsync(data)
      } catch (error) {
        console.error('Failed to create prompt:', error)
      }
    })
  }

  const onEditPrompt = async (id: string, data: PromptFormSchema) => {
    startTransition(async () => {
      try {
        await updatePromptMutation.mutateAsync({ id, data })
      } catch (error) {
        console.error('Failed to update prompt:', error)
      }
    })
  }

  const onDeletePrompt = async (id: string) => {
    startTransition(async () => {
      try {
        await deletePromptMutation.mutateAsync(id)
      } catch (error) {
        console.error('Failed to delete prompt:', error)
      }
    })
  }

  const handleTabChange = (value: string) => {
    navigate({ to: `/account/${value}` })
  }

  if (isPendingUser) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">
            Loading account information...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center gap-6 p-6 md:p-10">
      <div className="flex w-full max-w-4xl flex-col gap-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight">Account</h1>
          <p className="text-muted-foreground">
            Manage your profile and preferences
          </p>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={handleTabChange}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="prompts">Prompts</TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="mt-6">
            <ProfileForm
              onSubmit={onProfileSubmit}
              isPending={isPending}
              formData={profileFormData}
            />
          </TabsContent>

          <TabsContent value="settings" className="mt-6">
            <SettingsForm
              onSubmit={onSettingsSubmit}
              isPending={isPending}
              formData={settingsFormData}
            />
          </TabsContent>

          <TabsContent value="prompts" className="mt-6">
            {isLoadingPrompts ? (
              <div className="flex items-center justify-center p-8">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                  <p className="text-muted-foreground">Loading prompts...</p>
                </div>
              </div>
            ) : (
              <PromptsList
                prompts={prompts}
                onCreate={onCreatePrompt}
                onEdit={onEditPrompt}
                onDelete={onDeletePrompt}
                isPending={isPending}
              />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
