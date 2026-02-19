import { AnyRoute, createRoute } from '@tanstack/react-router'
import { useAuth } from '@/auth-provider'
import { LoginForm } from '@/components/session/login-form'
import { useGenericPost } from '@/lib/query-hooks'
import { LoginFormSchema } from '@/lib/zod/auth-schema'
import { useTransition } from 'react'
import { useNavigate } from '@tanstack/react-router'

export function getLoginRoutes(route: AnyRoute): AnyRoute[] {
  return [
    createRoute({
      getParentRoute: () => route,
      path: '/login',
      component: LoginPage,
    }),
  ]
}

export function LoginPage() {
  const [isPending, startTransition] = useTransition()
  const navigate = useNavigate()
  const { refreshCurrentUser } = useAuth()
  const loginMutation = useGenericPost()

  const onSubmit = async (data: LoginFormSchema) => {
    console.log('onSubmit-> data ->', data)
    startTransition(async () => {
      try {
        const res = await loginMutation.mutateAsync({
          path: '/login',
          data,
        })
        if (res?.token) {
          await refreshCurrentUser()
          navigate({ to: '/' })
        }
      } catch (error) {
        console.error('Login failed:', error)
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
