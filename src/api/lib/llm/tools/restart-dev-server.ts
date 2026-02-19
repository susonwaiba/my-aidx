import { ChatCompletionTool } from 'openai/resources'
import { terminal } from './terminal'

export const restartDevServerTool: ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'restart_dev_server',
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

export type RestartDevServerArgs = {
  projectId?: string
}

export const restartDevServer = async ({
  projectId,
}: RestartDevServerArgs): Promise<string> => {
  const preCommand = `kill -9 $(ps -aux | grep "next-server" | awk 'NR==1 {print $2}') || true`
  const out1 = await terminal({
    command: preCommand,
    projectId,
  })
  console.log('out1------------->', out1)
  const command = `npm run dev &`
  const out2 = await terminal({
    command,
    projectId,
  })
  console.log('out2------------->', out2)
  return out2
}
