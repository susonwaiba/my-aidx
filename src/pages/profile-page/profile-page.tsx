import { useAuth } from '@/auth-provider'
import { ProfileForm } from '@/components/profile/profile-form'
import { requestPut } from '@/lib/requestHelper'
import { ProfileFormSchema } from '@/lib/zod/profile-schema'
import { useTransition } from 'react'

export function ProfilePage() {
  const [isPending, startTransition] = useTransition()
  const {
    currentUser,
    isPending: isPendingUser,
    refreshCurrentUser,
  } = useAuth()

  // Format the user data for the form
  const formData: ProfileFormSchema = {
    firstName: currentUser?.firstName || '',
    lastName: currentUser?.lastName || '',
    email: currentUser?.email || '',
    role: currentUser?.roles?.join(', ') || 'USER',
    createdAt: currentUser?.createdAt
      ? new Date(currentUser.createdAt).toLocaleDateString()
      : '',
  }

  const onSubmit = async (data: ProfileFormSchema) => {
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

  return (
    <div className="flex flex-col items-center justify-center gap-6 p-6 md:p-10">
      <div className="flex w-full max-w-md flex-col gap-6">
        {isPendingUser ? (
          'Loading...'
        ) : (
          <ProfileForm
            onSubmit={onSubmit}
            isPending={isPending}
            formData={formData}
          />
        )}
      </div>
    </div>
  )
}
