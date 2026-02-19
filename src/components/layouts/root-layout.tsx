import { ReactElement } from 'react'
import { Outlet } from '@tanstack/react-router'

export type RootLayoutProps = {
  children?: ReactElement | ReactElement[]
}

export function RootLayout(props: RootLayoutProps) {
  return (
    <>
      {props?.children}
      <Outlet />
    </>
  )
}
