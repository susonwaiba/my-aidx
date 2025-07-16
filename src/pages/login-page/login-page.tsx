import { useAuth } from '@/auth-provider'
import { LoginForm } from '@/components/session/login-form'
import { requestPost } from '@/lib/requestHelper'
import { LoginFormSchema } from '@/lib/zod/auth-schema'
import { useTransition } from 'react'
import { useNavigate } from 'react-router'

export function LoginPage() {
  const [isPending, startTransition] = useTransition()
  const navigate = useNavigate()
  const { refreshCurrentUser } = useAuth()

  const onSubmit = async (data: LoginFormSchema) => {
    console.log('onSubmit-> data ->', data)
    startTransition(async () => {
      const res = await requestPost({
        path: '/login',
        data,
      })
      if (res?.token) {
        await refreshCurrentUser()
        navigate('/')
      }
    })
  }

  return (
    <div className="bg-muted flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex items-center gap-2 self-center font-bold">
          AI-DX
        </div>
        <LoginForm onSubmit={onSubmit} isPending={isPending} />
      </div>
    </div>
  )
}
