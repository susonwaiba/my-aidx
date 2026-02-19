import { ChatCompletionTool } from 'openai/resources'
import { Tool, ToolUnion } from '@anthropic-ai/sdk/resources'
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
  restartDevServer,
  restartDevServerTool,
} from '@/api/lib/llm/tools/restart-dev-server'

export const TOOLS: ChatCompletionTool[] = [
  getCurrentWeatherTool,
  terminalTool,
  // lintFixerTool,
  // testRunnerTool,
  // testCoverageRunnerTool,
  restartDevServerTool,
  buildProjectTool,
]

const TOOLS_FOR_PROJECT: string[] = [
  'terminal',
  'restart_dev_server',
  'build_project',
  // 'lint_fixer',
  // 'test_runner',
  // 'test_coverage_runner',
]

const TOOLS_NOT_FOR_PROJECT: string[] = ['get_current_weather']

const TOOLS_UPDATE_DATA: Record<string, { description: string }> = {
  // write_file: {
  //   description:
  //     "Create a new file with content or completely overwrite an existing file with new content. Use with caution as it will overwrite existing files without warning. Handles text content with proper encoding. Only works within allowed directories.",
  // },
}

export type GetToolsArgs = {
  projectId?: string
  chatId?: string
}

export const getTools = async ({
  projectId,
  chatId,
}: GetToolsArgs): Promise<ChatCompletionTool[]> => {
  let tools = TOOLS.filter((systemTool) => {
    if (systemTool.type === 'function') {
      const functionTool = systemTool.function
      if (TOOLS_FOR_PROJECT.includes(functionTool.name)) {
        if (!projectId) {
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

  if (projectId) {
    tools = await loadMcpTools({ projectId, chatId, tools })
  }

  for (const tool of tools) {
    const functionTool = tool.function
    if (TOOLS_UPDATE_DATA[functionTool.name]) {
      functionTool.description =
        TOOLS_UPDATE_DATA[functionTool.name].description
    }
  }

  return tools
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
}

export const callFunction = async ({
  name,
  args,
  projectId,
}: CallFunctionArgs) => {
  if (name === 'get_current_weather') {
    return await getCurrentWeather(args)
  } else if (name === 'bash' && projectId) {
    return await terminal({ ...args, projectId })
  } else if (name === 'terminal' && projectId) {
    return await terminal({ ...args, projectId })
  } else if (name === 'test_runner' && projectId) {
    return await testRunner({ ...args, projectId })
  } else if (name === 'test_coverage_runner' && projectId) {
    return await testCoverageRunner({ ...args, projectId })
  } else if (name === 'lint_fixer' && projectId) {
    return await lintFixer({ ...args, projectId })
  } else if (name === 'restart_dev_server' && projectId) {
    return await restartDevServer({ ...args, projectId })
  } else if (name === 'build_project' && projectId) {
    return await buildProject({ ...args, projectId })
  } else if (projectId) {
    return callMcpFunction({
      projectId: projectId,
      name,
      args,
    })
  }

  return `Tool ${name} not found`
}
