import * as z from 'zod'
// npm install deepagents langchain @langchain/core
import { createDeepAgent } from 'deepagents'
import { tool } from 'langchain'

export async function createMainDeepAgent() {
  const getWeather = tool(({ city }) => `It's always sunny in ${city}!`, {
    name: 'get_weather',
    description: 'Get the weather for a given city',
    schema: z.object({
      city: z.string(),
    }),
  })

  const agent = createDeepAgent({
    tools: [getWeather],
  })

  return await agent.invoke({
    messages: [{ role: 'user', content: "What's the weather in Tokyo?" }],
  })
}
