import { useAuth } from '@/auth-provider'
import { ReactElement } from 'react'
import { Navigate, Outlet } from '@tanstack/react-router'

export type GuestLayoutProps = {
  children?: ReactElement | ReactElement[]
}

export function GuestLayout(props: GuestLayoutProps) {
  const { isAuthenticated, isPending } = useAuth()
  if (isAuthenticated && !isPending) {
    return <Navigate to="/" replace />
  }
  return (
    <>
      {props?.children}
      <Outlet />
    </>
  )
}
