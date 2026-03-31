import { ChatCompletionTool } from 'openai/resources'
import { terminal } from './terminal'

export const startRestartDevServerTool: ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'start_restart_dev_server',
    description: 'Start or restart project dev server',
    parameters: {
      type: 'object',
      properties: {
        isForce: {
          type: 'boolean',
          description: 'Is force restart',
        },
      },
      required: [],
      additionalProperties: false,
    },
    strict: true,
  },
}

export type StartRestartDevServerArgs = {
  projectId?: string
}

export const startRestartDevServer = async ({
  projectId,
}: StartRestartDevServerArgs): Promise<string> => {
  const preCommand = `kill -9 $(ps -aux | grep "next-server" | awk 'NR==1 {print $2}') || true`
  await terminal({
    command: preCommand,
    projectId,
  })
  const command = `npm run dev &`
  const out2 = await terminal({
    command,
    projectId,
  })
  return out2
}
