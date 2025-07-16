import { useAuth } from '@/auth-provider'
import { ProfileForm } from '@/components/profile/profile-form'
import { SettingsForm } from '@/components/settings/settings-form'
import { PromptsList } from '@/components/prompts/prompts-list'
import { requestPut, requestGet, requestPost, requestDelete } from '@/lib/requestHelper'
import { ProfileFormSchema } from '@/lib/zod/profile-schema'
import { SettingsFormSchema } from '@/lib/zod/settings-schema'
import { PromptFormSchema } from '@/lib/zod/prompt-schema'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTransition, useState, useEffect } from 'react'
import { useParams, useNavigate, Navigate } from 'react-router'

export function AccountPage() {
  const [isPending, startTransition] = useTransition()
  const [prompts, setPrompts] = useState<any[]>([])
  const [isLoadingPrompts, setIsLoadingPrompts] = useState(false)
  const { tab } = useParams()
  const navigate = useNavigate()
  const {
    currentUser,
    isPending: isPendingUser,
    refreshCurrentUser,
  } = useAuth()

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
      const res = await requestPut({
        path: '/profile',
        data: {
          firstName: data.firstName,
          lastName: data.lastName,
        },
      })
      if (res?.user) {
        await refreshCurrentUser()
        // Optionally show success message or redirect
      }
    })
  }

  const onSettingsSubmit = async (data: SettingsFormSchema) => {
    startTransition(async () => {
      try {
        const res = await requestPut({
          path: '/settings',
          data: data,
        })
        if (res?.success) {
          // Optionally show success message or refresh user data
          console.log('Settings updated successfully')
        }
      } catch (error) {
        console.error('Failed to update settings:', error)
        // Handle error - show error message to user
      }
    })
  }

  // Prompts handlers
  const loadPrompts = async () => {
    setIsLoadingPrompts(true)
    try {
      const res = await requestGet({ path: '/prompts' })
      if (res) {
        setPrompts(res)
      }
    } catch (error) {
      console.error('Failed to load prompts:', error)
    } finally {
      setIsLoadingPrompts(false)
    }
  }

  const onCreatePrompt = async (data: PromptFormSchema) => {
    startTransition(async () => {
      try {
        const res = await requestPost({
          path: '/prompts',
          data: data,
        })
        if (res) {
          await loadPrompts()
        }
      } catch (error) {
        console.error('Failed to create prompt:', error)
      }
    })
  }

  const onEditPrompt = async (id: string, data: PromptFormSchema) => {
    startTransition(async () => {
      try {
        const res = await requestPut({
          path: '/prompts',
          data: { id, ...data },
        })
        if (res) {
          await loadPrompts()
        }
      } catch (error) {
        console.error('Failed to update prompt:', error)
      }
    })
  }

  const onDeletePrompt = async (id: string) => {
    startTransition(async () => {
      try {
        const res = await requestDelete({
          path: `/prompts?promptId=${id}`,
        })
        if (res) {
          await loadPrompts()
        }
      } catch (error) {
        console.error('Failed to delete prompt:', error)
      }
    })
  }

  // Load prompts when tab is active
  useEffect(() => {
    if (activeTab === 'prompts') {
      loadPrompts()
    }
  }, [activeTab])

  const handleTabChange = (value: string) => {
    navigate(`/account/${value}`)
  }

  if (isPendingUser) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading account information...</p>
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

        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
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