import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useMutation } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api'
import { useWebSocketContext } from '@/context/web-socket'
import { toast } from 'sonner'

export function SystemSettings() {
  const { refreshConfig } = useWebSocketContext()
  const syncModelsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('/api/admin/sync-models', {
        method: 'POST',
      })
      return res.json()
    },
    onSuccess: (data: { count?: number; failed?: string[] }) => {
      refreshConfig()
      toast.success(`Synced ${data.count || 0} models`)
      if (data.failed?.length) {
        toast.error(`Failed providers: ${data.failed.join(', ')}`)
      }
    },
    onError: () => {
      toast.error('Failed to sync models')
    },
  })

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">System Settings</h2>

      <Card>
        <CardHeader>
          <CardTitle>Model Synchronization</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            Sync models from enabled LLM providers. This will fetch available models
            from each provider and update the database.
          </p>
          <Button
            onClick={() => syncModelsMutation.mutate()}
            disabled={syncModelsMutation.isPending}
          >
            {syncModelsMutation.isPending ? 'Syncing...' : 'Sync Models Now'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>WebSocket Server</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            Manage WebSocket server settings and connections.
          </p>
          <div className="flex gap-2">
            <Button variant="outline">View Active Connections</Button>
            <Button variant="destructive">Restart Server</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Database</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            Database management and maintenance tasks.
          </p>
          <div className="flex gap-2">
            <Button variant="outline">Run Migration</Button>
            <Button variant="outline">Backup Database</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
