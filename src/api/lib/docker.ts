import Docker from 'dockerode'
import { callFunction } from '@/api/lib/llm/tools'

export const docker = new Docker({ socketPath: '/var/run/docker.sock' })

export type SetupDockerContainerForProjectProps = {
  userId: string
  projectId: string
  onMessage?: (props: { message: string }) => Promise<void>
}

export const setupDockerContainerForProject = async ({
  userId,
  projectId,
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
    try {
      const container = await docker.createContainer({
        name: dockerContainerName,
        Tty: true,
        Image: 'dx-node:latest',
        WorkingDir: '/project',
        // Lets forward the port 3000 to the host port 3001
        ExposedPorts: {
          '3000/tcp': {
            HostPort: '3001',
          },
        },
      })
      const containerInfo = await container.inspect()
      if (containerInfo.Id) {
        const text = 'Starting new container'
        if (onMessage) {
          onMessage({ message: text })
        }
        await container.start()
        const setupCommands = [
          'npx --yes create-next-app@latest app --tailwind --typescript --eslint --import-alias --app --src-dir --turbopack --empty --use-npm --yes',
        ]
        for (const command of setupCommands) {
          const output = await callFunction({
            name: 'terminal',
            args: {
              command,
              user: 'node',
              cwd: '/project',
            },
            projectId: projectId,
          })
          if (onMessage) {
            onMessage({ message: output })
          }
        }
      }
    } catch (error) {
      console.error('Error while creating new container:', error)
      const text = 'Error while creating new container.'
      if (onMessage) {
        onMessage({ message: text })
      }
    }
  }
}
