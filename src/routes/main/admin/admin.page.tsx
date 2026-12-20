import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useParams, useNavigate, Navigate } from '@tanstack/react-router'
import { ProviderConfigList } from '@/components/admin/provider-config-list'
import { CodeHarnessConfigList } from '@/components/admin/code-harness-config-list'
import { ChatHeader } from '@/components/chat-layout/chat-header'
import { SystemSettings } from '@/components/admin/system-settings'

const VALID_TABS = ['providers', 'code-harnesses', 'system'] as const

export function AdminPage() {
  const { tab } = useParams({ strict: false })
  const navigate = useNavigate()

  if (tab && !(VALID_TABS as ReadonlyArray<string>).includes(tab)) {
    return <Navigate to="/admin/providers" replace />
  }

  const activeTab = tab || 'providers'

  const handleTabChange = (value: string) => {
    navigate({ to: `/admin/${value}` })
  }

  return (
    <div className="px-4 pb-4">
      <ChatHeader title="Admin Settings" />
      <div className="w-full max-w-4xl flex flex-col gap-6 mx-auto">
        <Tabs
          value={activeTab}
          onValueChange={handleTabChange}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="providers">LLM Providers</TabsTrigger>
            <TabsTrigger value="code-harnesses">Code Harnesses</TabsTrigger>
            <TabsTrigger value="system">System Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="providers" className="mt-6">
            <ProviderConfigList />
          </TabsContent>

          <TabsContent value="code-harnesses" className="mt-6">
            <CodeHarnessConfigList />
          </TabsContent>

          <TabsContent value="system" className="mt-6">
            <SystemSettings />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
