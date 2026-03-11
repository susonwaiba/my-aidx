import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import {
  callFileSystemFunction,
  getFileSystemClient,
} from '@/api/lib/llm/mcp/filesystem'
import { ChatCompletionTool } from 'openai/resources'
// import {
//   callKnowledgeGraphFunction,
//   getKnowledgeGraphClient,
// } from '@/api/lib/llm/mcp/knowledgeGraph'
import {
  callLanguageServerFunction,
  getLanguageServerClient,
} from '@/api/lib/llm/mcp/language-server'

export type ProjectMcpBlock = {
  projectId?: string
  chatId?: string
  mcpClients: Record<string, Client>
  tools: ChatCompletionTool[]
  toolClientMap: Record<string, string>
  expiresAt: Date
}
const projectMcpBlockCacheList: Record<string, ProjectMcpBlock> = {}

const MCP_TOOLS_CONFIG: Record<
  string,
  Record<string, { enable?: boolean; description?: string }>
> = {
  file_system: {
    write_file: {
      enable: true,
      // description:
      //   'Create a new file with content or completely overwrite an existing file with new content. Use with caution as it will overwrite existing files without warning. Handles text content with proper encoding. Only works within allowed directories.',
    },
    edit_file: {
      enable: true,
    },
  },
  language_server: {
    edit_file: {
      enable: false,
    },
  },
}

export type GetProjectMcpBlockProps = {
  projectId?: string
  chatId?: string
  force?: boolean
}

export const getProjectMcpBlock = async (
  props: GetProjectMcpBlockProps
): Promise<ProjectMcpBlock> => {
  const cacheKey = `mcp-${props.projectId || 'null'}-${props.chatId || 'null'}`
  if (
    !projectMcpBlockCacheList[cacheKey] ||
    projectMcpBlockCacheList[cacheKey].expiresAt < new Date() ||
    props.force
  ) {
    const clients: Record<string, Client> = {
      // knowledge_graph: await getKnowledgeGraphClient({
      //   projectId: props.projectId,
      //   chatId: props.chatId,
      // }),
    }
    if (props.projectId) {
      try {
        clients['file_system'] = await getFileSystemClient({
          projectId: props.projectId,
        })
      } catch (error) {
        console.error('Error while loading file_system MCP: ', error)
      }
      try {
        clients['language_server'] = await getLanguageServerClient({
          projectId: props.projectId,
        })
      } catch (error) {
        console.error('Error while loading language_server MCP: ', error)
      }
    }
    const tools: Array<ChatCompletionTool> = []
    const toolClientMap: Record<string, string> = {}
    for (const clientKey in clients) {
      const client = clients[clientKey]
      const config = MCP_TOOLS_CONFIG[clientKey]
      const toolResult = await client.listTools()
      if (toolResult?.tools?.length) {
        for (const clientTool of toolResult.tools) {
          if (
            config &&
            config[clientTool.name] &&
            config[clientTool.name].enable === false
          ) {
            continue
          }
          const toolDescription =
            config && config[clientTool.name]?.description
              ? config[clientTool.name].description
              : clientTool.description
          tools.push({
            type: 'function',
            function: {
              name: clientTool.name,
              description: toolDescription,
              parameters: {
                type: clientTool.inputSchema?.type ?? 'object',
                properties: clientTool.inputSchema?.properties ?? {},
                required: clientTool.inputSchema?.required ?? [],
                additionalProperties:
                  clientTool.inputSchema?.additionalProperties ?? false,
              },
              strict: true,
            },
          })
          toolClientMap[clientTool.name] = clientKey
        }
      }
    }
    const now = new Date()
    const expiresAt = new Date(now.getTime() + 60 * 60 * 1000)
    projectMcpBlockCacheList[cacheKey] = {
      projectId: props.projectId,
      chatId: props.chatId,
      mcpClients: clients,
      tools,
      toolClientMap,
      expiresAt,
    }
  }

  return projectMcpBlockCacheList[cacheKey]
}

export type LoadMcpToolsProps = {
  projectId?: string
  chatId?: string
  tools: Array<ChatCompletionTool>
}

export const loadMcpTools = async ({
  projectId,
  chatId,
  tools,
}: LoadMcpToolsProps): Promise<ChatCompletionTool[]> => {
  try {
    const mcpBlock = await getProjectMcpBlock({ projectId, chatId })
    if (mcpBlock && mcpBlock.tools && mcpBlock.tools.length) {
      for (const mcpTool of mcpBlock.tools) {
        const existingTool = tools.find(
          (tool) => tool.function.name === mcpTool.function.name
        )
        if (!existingTool) {
          tools.push(mcpTool)
        }
      }
    }
    return tools
  } catch (error) {
    console.error('Error loading MCP tools:', error)
    return tools
  }
}

export type CallMcpFunctionProps = {
  projectId: string
  name: string
  args: any
}

export const callMcpFunction = async ({
  projectId,
  name,
  args,
}: CallMcpFunctionProps): Promise<string> => {
  const mcpBlock = await getProjectMcpBlock({ projectId })
  if (!mcpBlock || !mcpBlock.toolClientMap[name]) {
    console.error('MCP block not found or tool not found:', mcpBlock, name)
    return `Error: Tool "${name}" not found`
  }
  const clientKey = mcpBlock.toolClientMap[name]
  if (clientKey && !mcpBlock.mcpClients[clientKey]) {
    console.error('Client not found for key:', clientKey)
    return `Error: Client "${clientKey}" not found`
  }
  const client = mcpBlock.mcpClients[clientKey]

  if (clientKey === 'file_system') {
    return await callFileSystemFunction({ client, name, args })
  }
  if (clientKey === 'language_server') {
    return await callLanguageServerFunction({ client, name, args })
  }
  // if (clientKey === 'knowledge_graph') {
  //   return await callKnowledgeGraphFunction({ client, name, args })
  // }

  return ''
}
