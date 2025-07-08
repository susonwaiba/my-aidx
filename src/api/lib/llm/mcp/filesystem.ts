import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'

export type GetFileSystemClientProps = {
  projectId: number
}

export const getFileSystemClient = async ({
  projectId,
}: GetFileSystemClientProps): Promise<Client> => {
  const transport = new StdioClientTransport({
    command: 'docker',
    args: [
      'exec',
      '-i',
      '--user=node',
      `project-node-${projectId}`,
      'npx',
      '-y',
      '@modelcontextprotocol/server-filesystem',
      '/project',
    ],
  })

  const client = new Client({
    name: 'filesystem-client',
    version: '1.0.0',
  })

  await client.connect(transport)

  const serverVersion = client.getServerVersion()
  console.log('Server version:', serverVersion)

  return client
}

export type CallFileSystemFunctionProps = {
  client: Client
  name: string
  args: any
}

export const callFileSystemFunction = async ({
  client,
  name,
  args,
}: CallFileSystemFunctionProps) => {
  console.log('callFileSystemFunction ------>', name, args)
  const resultLines: string[] = []
  try {
    const toolResult = await client.callTool({
      name,
      arguments: args,
    })
    if (toolResult) {
      if (toolResult && toolResult?.content) {
        const resultContent = toolResult?.content as Array<any>
        if (resultContent?.length && resultContent[0]?.type === 'text') {
          resultLines.push(resultContent[0]?.text)
        }
      }
    }
  } catch (error) {
    console.error('Error calling MCP function:', error)
  }
  if (resultLines?.length > 0 && resultLines[0] !== '') {
    if (resultLines.join('\n')?.startsWith('```')) {
      return resultLines.join('\n')
    }
    return '```text\n' + resultLines.join('\n') + '```'
  }

  return ''
}
