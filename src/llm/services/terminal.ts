import { docker } from '@/api/lib/docker'

const UNSAFE_COMMANDS = [
  'ls -R',
  'npm run dev',
  'cd /project/app && npm run dev',
]

export interface ContainerTerminalProps {
  containerName?: string
  command?: string
  cwd?: string
  user?: string
}

export async function containerTerminal(props: ContainerTerminalProps) {
  if (!props.command) {
    throw new Error('You must pass text command to run.')
  }
  if (UNSAFE_COMMANDS.includes(props.command)) {
    throw new Error(
      'You cannot run this command, it will freeze terminal output.'
    )
  }
  if (!props.containerName) {
    throw new Error('You must pass container name to run command.')
  }
  const container = docker.getContainer(props.containerName)

  const exec = await container.exec({
    Cmd: ['bash', '-c', props.command],
    AttachStdout: true,
    AttachStderr: true,
    Tty: true,
    WorkingDir: props.cwd ?? '/project',
    User: props.user ?? 'node',
  })
  const stream = await exec.start({ Detach: false, Tty: true })

  return new Promise((resolve, reject) => {
    const output: string[] = ['']
    stream.on('data', (data: Buffer) => {
      const str = data.toString()
      output.push(str)
    })
    stream.on('error', (err: Error) => {
      reject(err)
    })
    const onComplete = () => {
      resolve(output.join(''))
    }
    stream.on('end', () => {
      onComplete()
    })
    stream.on('finish', () => {
      onComplete()
    })
  })
}
