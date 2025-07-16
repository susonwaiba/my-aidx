import './globals.css'

import { Route, Routes } from 'react-router'
import { ChatPage } from '@/pages/chat-page/chat-page'
import { NotFoundPage } from '@/pages/not-found-page/not-found-page'
import { LoginPage } from '@/pages/login-page/login-page'
import { ChatLayout } from '@/components/chat-layout/chat-layout'
import { ThemeProvider } from '@/components/theme-provider/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { GuestLayout } from '@/components/guest-layout/guest-layout'
import { AccountPage } from '@/pages/account-page/account-page'
import { ProjectsPage } from '@/pages/projects-page/projects-page'

export function App() {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="ui-theme">
      <Routes>
        <Route element={<ChatLayout />}>
          <Route index element={<ChatPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/account/:tab" element={<AccountPage />} />
          <Route path="/search" element={<ChatPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/c/new" element={<ChatPage />} />
          <Route path="/c/:id" element={<ChatPage />} />
          <Route path="/p/:pid/c/new" element={<ChatPage />} />
          <Route path="/p/:pid/c/:id" element={<ChatPage />} />
        </Route>
        <Route element={<GuestLayout />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <Toaster />
    </ThemeProvider>
  )
}
