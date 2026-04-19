import z from 'zod'
import { createAgent, tool } from 'langchain'
import { getOllamaModel } from '@/llm/models/ollama'

const getWeather = tool(
  async ({ city }) => {
    return `The weather in ${city} is always sunny!`
  },
  {
    name: 'get_weather',
    description: 'Get weather for a given city.',
    schema: z.object({
      city: z.string(),
    }),
  }
)

const model = getOllamaModel()

const agent = createAgent({
  model,
  tools: [getWeather],
})

for await (const chunk of await agent.stream(
  { messages: [{ role: 'user', content: 'what is the weather in sf' }] },
  { streamMode: 'updates' }
)) {
  const [step, content] = Object.entries(chunk)[0]
  console.log(`step: ${step}`)
  console.log(`content: ${JSON.stringify(content, null, 2)}`)
}
