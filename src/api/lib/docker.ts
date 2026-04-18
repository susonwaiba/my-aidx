import Docker from 'dockerode'

export const docker = new Docker({ socketPath: '/var/run/docker.sock' })

export type SetupDockerContainerForProjectProps = {
  userId: string
  projectId: string
  onMessage?: (props: { message: string }) => Promise<void>
}

export const setupDockerContainerForProject = async ({
  userId,
  onMessage,
}: SetupDockerContainerForProjectProps) => {
  const dockerContainerName = `user-node-${userId}`
  try {
    const container = docker.getContainer(dockerContainerName)
    const containerInfo = await container.inspect()
    if (!containerInfo.State.Running) {
      const text = 'Container is not running, starting it now'
      if (onMessage) {
        onMessage({ message: text })
      }
      await container.start()
      if (onMessage) {
        onMessage({ message: 'Docker container is ready 🥳' })
      }
    }
  } catch (error) {
    console.error('Error fetching container info:', error)
    const text = 'Error while setting up container.'
    if (onMessage) {
      onMessage({ message: text })
    }
  }
}
