import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'

export type GetLanguageServerClientProps = {
  projectId: number
}

export const getLanguageServerClient = async ({
  projectId,
}: GetLanguageServerClientProps): Promise<Client> => {
  // /home/node/go/bin/mcp-language-server --workspace /project --lsp typescript-language-server -- --stdio
  const transport = new StdioClientTransport({
    command: 'docker',
    args: [
      'exec',
      '-i',
      '--user=node',
      `project-node-${projectId}`,
      '/home/node/go/bin/mcp-language-server',
      '--workspace',
      '/project',
      '--lsp',
      'typescript-language-server',
      '--',
      '--stdio',
    ],
  })

  const client = new Client({
    name: 'language-server-client',
    version: '1.0.0',
  })

  await client.connect(transport)

  return client
}

export type CallLanguageServerFunctionProps = {
  client: Client
  name: string
  args: any
}

export const callLanguageServerFunction = async ({
  client,
  name,
  args,
}: CallLanguageServerFunctionProps) => {
  console.log('callLanguageServerFunction ------>', name, args)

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
