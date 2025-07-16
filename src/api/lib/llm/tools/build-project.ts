import { ChatCompletionTool } from 'openai/resources'
import { terminal } from '@/api/lib/llm/tools/terminal'

export const buildProjectTool: ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'build_project',
    description: 'Build current project.',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
      additionalProperties: false,
    },
    strict: true,
  },
}

export type BuildProjectArgs = {
  projectId?: string
}

export const buildProject = async ({
  projectId,
}: BuildProjectArgs): Promise<string> => {
  const command = `npm run build`
  return await terminal({
    command,
    projectId,
  })
}
