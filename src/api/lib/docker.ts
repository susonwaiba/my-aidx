import Docker from 'dockerode'
import { callFunction } from '@/api/lib/llm/tools'

export const docker = new Docker({ socketPath: '/var/run/docker.sock' })

export type SetupDockerContainerForProjectProps = {
  projectId: string
  onMessage?: (props: { message: string }) => Promise<void>
}

export const setupDockerContainerForProject = async ({
  projectId,
  onMessage,
}: SetupDockerContainerForProjectProps) => {
  const dockerContainerName = `project-node-${projectId}`
  try {
    const container = docker.getContainer(dockerContainerName)
    const containerInfo = await container.inspect()
    if (containerInfo.State.Running) {
      const text = 'Container is already running'
      console.log(text)
      if (onMessage) {
        onMessage({ message: text })
      }

      // const setupCommands = ["go install github.com/isaacphi/mcp-language-server@latest"];
      const setupCommands = [
        // "chown -R node /usr/local/lib/node_modules",
        // "chown -R node /usr/local/bin",
        // "echo 'export PATH=\"$PATH:/home/node/go/bin\"' >> /home/node/.bashrc",
        // "echo 'export PATH=\"$PATH:/home/node/go/bin\"' >> /root/.bashrc",
        // 'echo \'export PATH="$PATH:/usr/local/go1.24.0/go/bin"\' >> /home/node/.bashrc',
        // 'echo \'export PATH="$PATH:/usr/local/go1.24.0/go/bin"\' >> /root/.bashrc',
        // "rm go1.24.0.linux-amd64.tar.gz",
        // "wget https://go.dev/dl/go1.24.0.linux-amd64.tar.gz",
        // "tar -C /usr/local/go1.24.0 -xzf go1.24.0.linux-amd64.tar.gz",
        // "go install github.com/isaacphi/mcp-language-server@latest",
      ]
      for (const command of setupCommands) {
        const output = await callFunction({
          name: 'terminal',
          args: {
            command,
            user: 'root',
            cwd: '/',
          },
          projectId: projectId,
        })
        if (onMessage) {
          onMessage({ message: output })
        }
      }
    } else {
      const text = 'Container is not running, starting it now'
      console.log(text)
      if (onMessage) {
        onMessage({ message: text })
      }
      await container.start()
      const setupCommands = ['chown -R node /project', 'chmod g+s /project']
      for (const command of setupCommands) {
        const output = await callFunction({
          name: 'terminal',
          args: {
            command,
            user: 'root',
            cwd: '/',
          },
          projectId: projectId,
        })
        if (onMessage) {
          onMessage({ message: output })
        }
      }
    }
  } catch (error) {
    console.error('Error fetching container info:', error)
    try {
      const container = await docker.createContainer({
        name: dockerContainerName,
        Tty: true,
        Image: 'node:lts',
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
        console.log(text)
        if (onMessage) {
          onMessage({ message: text })
        }
        await container.start()
        const setupCommands = [
          'apt update -y',
          'rm go1.24.0.linux-amd64.tar.gz',
          'wget https://go.dev/dl/go1.24.0.linux-amd64.tar.gz',
          'mkdir -p /usr/local/go1.24.0',
          'tar -C /usr/local/go1.24.0 -xzf go1.24.0.linux-amd64.tar.gz',
          'echo \'export PATH="$PATH:/usr/local/go1.24.0/go/bin"\' >> /home/node/.bashrc',
          'echo \'export PATH="$PATH:/usr/local/go1.24.0/go/bin"\' >> /root/.bashrc',
          'mkdir /project',
          // npx create-next-app@latest project --tailwind --typescript --eslint --import-alias --app --src-dir --turbopack --empty --use-npm --yes
          'npx --yes create-next-app@latest project --tailwind --typescript --eslint --import-alias --app --src-dir --turbopack --empty --use-npm --yes',
          'chown -R node /project',
          'chmod g+s /project',
          'echo \'export PATH="$PATH:/home/node/go/bin"\' >> /home/node/.bashrc',
          'echo \'export PATH="$PATH:/home/node/go/bin"\' >> /root/.bashrc',
          'chown -R node /usr/local/lib/node_modules',
          'chown -R node /usr/local/bin',
          'source ~/.bashrc',
        ]
        for (const command of setupCommands) {
          const output = await callFunction({
            name: 'terminal',
            args: {
              command,
              user: 'root',
              cwd: '/',
            },
            projectId: projectId,
          })
          if (onMessage) {
            onMessage({ message: output })
          }
        }
        const nodeUserSetupCommands = [
          'source ~/.bashrc',
          '/usr/local/go1.24.0/go/bin/go install github.com/isaacphi/mcp-language-server@latest',
          'npm install -g typescript typescript-language-server',
        ]
        for (const command of nodeUserSetupCommands) {
          const output = await callFunction({
            name: 'terminal',
            args: {
              command,
              user: 'node',
              cwd: '/home/node',
            },
            projectId: projectId,
          })
          if (onMessage) {
            onMessage({ message: output })
          }
        }
        const rootUserSetupCommands = [
          'chown -R node /usr/local/lib/node_modules',
          'chown -R node /usr/local/bin',
          'source ~/.bashrc',
        ]
        for (const command of rootUserSetupCommands) {
          const output = await callFunction({
            name: 'terminal',
            args: {
              command,
              user: 'root',
              cwd: '/',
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
