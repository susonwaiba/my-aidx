import { ChatCompletionTool } from 'openai/resources'
import { docker } from '@/api/lib/docker'

export const terminalTool: ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'terminal',
    description: 'Execute a bash command in the terminal.',
    parameters: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'The bash command to execute in the terminal.',
        },
      },
      required: ['command'],
      additionalProperties: false,
    },
    strict: true,
  },
}

const UNSAFE_COMMANDS = ['ls -R', 'npm run dev', 'cd /project && npm run dev']

export type TerminalArgs = {
  command: string
  cwd?: string
  user?: string
  projectId?: string
}

export const terminal = async ({
  command,
  cwd,
  user,
  projectId,
}: TerminalArgs): Promise<string> => {
  if (!projectId) {
    return 'Project ID is required to execute bash commands.'
  }

  if (
    command === 'ls -R' ||
    command === 'ls -R .' ||
    command === 'ls -R ./' ||
    command === 'ls -R /'
  ) {
    throw new Error(
      'Use `git ls-files` command instead to list all files in project.'
    )
  }

  if (UNSAFE_COMMANDS.includes(command)) {
    throw new Error(
      'You cannot run this command, it will freeze terminal output.'
    )
  }

  const dockerContainerName = `project-node-${projectId}`
  const container = docker.getContainer(dockerContainerName)

  const exec = await container.exec({
    Cmd: ['bash', '-c', command],
    AttachStdout: true,
    AttachStderr: true,
    Tty: true,
    WorkingDir: cwd ?? '/project',
    User: user ?? 'node',
  })
  const stream = await exec.start({ Detach: false, Tty: true })

  return new Promise((resolve, reject) => {
    const output: string[] = ['']
    stream.on('data', (data: Buffer) => {
      const str = data.toString()
      output.push(str)
    })
    stream.on('error', (err: Error) => {
      console.log('terminal->err->', err)
      reject(err)
    })
    const onComplete = () => {
      const completeOutput = output.join('')
      console.log('terminal->onComplete', completeOutput)
      if (completeOutput && completeOutput !== '') {
        resolve('```console\n' + completeOutput + '```')
      }
      resolve('Ok')
    }
    stream.on('end', () => {
      onComplete()
    })
    stream.on('finish', () => {
      onComplete()
    })
  })
}
