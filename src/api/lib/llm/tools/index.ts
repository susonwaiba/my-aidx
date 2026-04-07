import { ChatCompletionTool } from 'openai/resources'
import { Tool, ToolUnion } from '@anthropic-ai/sdk/resources'
import { ProjectType } from '@/lib/project-type'
import {
  getCurrentWeather,
  getCurrentWeatherTool,
} from '@/api/lib/llm/tools/get-current-weather'
import { terminal, terminalTool } from '@/api/lib/llm/tools/terminal'
import { testRunner, testRunnerTool } from '@/api/lib/llm/tools/test-runner'
import {
  testCoverageRunner,
  testCoverageRunnerTool,
} from '@/api/lib/llm/tools/test-coverage-runner'
import { lintFixer, lintFixerTool } from '@/api/lib/llm/tools/lint-fixer'
import {
  buildProject,
  buildProjectTool,
} from '@/api/lib/llm/tools/build-project'
import { callMcpFunction, loadMcpTools } from '@/api/lib/llm/mcp'
import {
  startRestartDevServer,
  startRestartDevServerTool,
} from '@/api/lib/llm/tools/restart-dev-server'

export const TOOLS: ChatCompletionTool[] = [
  getCurrentWeatherTool,
  terminalTool,
  // lintFixerTool,
  // testRunnerTool,
  // testCoverageRunnerTool,
  startRestartDevServerTool,
  buildProjectTool,
]

const TOOLS_FOR_PROJECT: string[] = [
  'terminal',
  'start_restart_dev_server',
  'build_project',
  // 'lint_fixer',
  // 'test_runner',
  // 'test_coverage_runner',
]

const TOOLS_NOT_FOR_PROJECT: string[] = [
  'get_current_weather',
  'Read',
  'Write',
  'Edit',
]

const TOOLS_UPDATE_DATA: Record<
  string,
  { name?: string; description?: string }
> = {
  // write_file: {
  //   description:
  //     "Create a new file with content or completely overwrite an existing file with new content. Use with caution as it will overwrite existing files without warning. Handles text content with proper encoding. Only works within allowed directories.",
  // },
  definition: {
    name: 'lsp_definition',
  },
  diagnostics: {
    name: 'lsp_diagnostics',
  },
  hover: {
    name: 'lsp_hover',
  },
  references: {
    name: 'lsp_references',
  },
  rename_symbol: {
    name: 'lsp_rename_symbol',
  },
}

export type GetToolsArgs = {
  projectId?: string
  chatId?: string
  projectType?: ProjectType
}

export const getTools = async ({
  projectId,
  chatId,
  projectType,
}: GetToolsArgs): Promise<ChatCompletionTool[]> => {
  const useDockerProjectTools =
    Boolean(projectId) && projectType === ProjectType.DOCKER_CONTAINER_NEXTJS

  let tools = TOOLS.filter((systemTool) => {
    if (systemTool.type === 'function') {
      const functionTool = systemTool.function
      if (TOOLS_FOR_PROJECT.includes(functionTool.name)) {
        if (!useDockerProjectTools) {
          return false
        }
      }
      if (TOOLS_NOT_FOR_PROJECT.includes(functionTool.name)) {
        if (projectId) {
          return false
        }
      }
    }
    return true
  })

  if (useDockerProjectTools) {
    tools = await loadMcpTools({ projectId, chatId, tools })
  }

  return mapAndOverwriteTools(tools)
}

export const mapAndOverwriteTools = (tools: ChatCompletionTool[]) => {
  for (const tool of tools) {
    const functionTool = tool.function
    if (TOOLS_UPDATE_DATA[functionTool.name]) {
      if (TOOLS_UPDATE_DATA[functionTool.name].name) {
        functionTool.name = TOOLS_UPDATE_DATA[functionTool.name].name
      } else if (TOOLS_UPDATE_DATA[functionTool.name].description) {
        functionTool.description =
          TOOLS_UPDATE_DATA[functionTool.name].description
      }
    }
  }
  return tools
}

export const mapAndRollbackToolName = (name: string) => {
  for (const key of Object.keys(TOOLS_UPDATE_DATA)) {
    if (TOOLS_UPDATE_DATA[key]?.name === name) {
      return key
    }
  }
  return name
}

export const mapOpenAIToolsToClaude = (
  tools: Array<ChatCompletionTool> | undefined
): Array<ToolUnion> | undefined => {
  return tools?.map((tool) => {
    const functionTool = tool.function
    if (functionTool.name === 'terminal') {
      return {
        type: 'bash_20250124',
        name: 'bash',
      }
    }

    const mappedTool: Tool = {
      name: functionTool.name,
      description: functionTool.description,
      input_schema: functionTool.parameters as any,
    }
    return mappedTool
  })
}

export type CallFunctionArgs = {
  name: string
  args: any
  projectId?: string
  projectType?: ProjectType
}

const noDockerToolsMessage =
  'This project type does not support container or workspace tools.'

export const callFunction = async ({
  name,
  args,
  projectId,
  projectType,
}: CallFunctionArgs) => {
  const dockerToolsBlocked = projectType === ProjectType.DEFAULT

  if (name === 'get_current_weather') {
    return await getCurrentWeather(args)
  } else if (name === 'bash' && projectId) {
    if (dockerToolsBlocked) return noDockerToolsMessage
    return await terminal({ ...args, projectId })
  } else if (name === 'terminal' && projectId) {
    if (dockerToolsBlocked) return noDockerToolsMessage
    return await terminal({ ...args, projectId })
  } else if (name === 'test_runner' && projectId) {
    if (dockerToolsBlocked) return noDockerToolsMessage
    return await testRunner({ ...args, projectId })
  } else if (name === 'test_coverage_runner' && projectId) {
    if (dockerToolsBlocked) return noDockerToolsMessage
    return await testCoverageRunner({ ...args, projectId })
  } else if (name === 'lint_fixer' && projectId) {
    if (dockerToolsBlocked) return noDockerToolsMessage
    return await lintFixer({ ...args, projectId })
  } else if (name === 'start_restart_dev_server' && projectId) {
    if (dockerToolsBlocked) return noDockerToolsMessage
    return await startRestartDevServer({ ...args, projectId })
  } else if (name === 'build_project' && projectId) {
    if (dockerToolsBlocked) return noDockerToolsMessage
    return await buildProject({ ...args, projectId })
  } else if (projectId && !dockerToolsBlocked) {
    const aName = mapAndRollbackToolName(name)
    return callMcpFunction({
      projectId: projectId,
      name: aName,
      args,
    })
  }

  return `Tool ${name} not found`
}
