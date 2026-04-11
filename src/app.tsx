import { TooltipProvider } from '@/components/ui/tooltip'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { ThemeProvider } from '@/components/theme-provider/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { RouterProvider } from '@tanstack/react-router'
import { router } from '@/routes'
import { queryClient } from '@/lib/tanstack-query'
import { AuthProvider } from '@/auth-provider'

import './globals.css'

export function App() {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="ui-theme">
      <TooltipProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
          <Toaster
            position="top-right"
            offset={{
              top: 64,
            }}
          />
          {process.env.NODE_ENV !== 'production' ? (
            <TanStackDevtools
              plugins={[
                {
                  name: 'TanStack Query',
                  render: <ReactQueryDevtoolsPanel />,
                  defaultOpen: true,
                },
                {
                  name: 'TanStack Router',
                  render: <TanStackRouterDevtoolsPanel router={router} />,
                  defaultOpen: false,
                },
              ]}
            />
          ) : null}
        </QueryClientProvider>
      </TooltipProvider>
    </ThemeProvider>
  )
}
