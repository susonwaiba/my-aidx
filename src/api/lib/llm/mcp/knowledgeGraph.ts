import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'

export type GetKnowledgeGraphClientProps = {
  projectId?: number
  chatId?: number
}

export const getKnowledgeGraphClient = async ({
  projectId,
  chatId,
}: GetKnowledgeGraphClientProps): Promise<Client> => {
  // const basePath = "/home/suson/me/ai-chat/memory-data";
  // let memoryFile = `memory.json`;
  // if (projectId && chatId) {
  //   memoryFile = `project-${projectId}-chat-${chatId}-memory.json`;
  // } else if (projectId) {
  //   memoryFile = `project-${projectId}-memory.json`;
  // } else if (chatId) {
  //   memoryFile = `chat-${chatId}-memory.json`;
  // }
  // console.log("Knowledge Graph Memory File Path:", memoryFile);
  const transport = new StdioClientTransport({
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-memory'],
    // env: {
    //   MEMORY_FILE_PATH: memoryFile,
    // },
    // cwd: basePath,
    // args: ["-y", "@modelcontextprotocol/server-filesystem", basePath],
  })

  const client = new Client({
    name: 'knowledge-graph-client',
    version: '1.0.0',
  })

  await client.connect(transport)

  return client
}

export type CallKnowledgeGraphFunctionProps = {
  client: Client
  name: string
  args: any
}

export const callKnowledgeGraphFunction = async ({
  client,
  name,
  args,
}: CallKnowledgeGraphFunctionProps) => {
  console.log('callKnowledgeGraphFunction ------>', name, args)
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
