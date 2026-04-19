import { createAgent, tool } from 'langchain'
import { getOllamaModel } from '../src/llm/models/ollama'
import z from 'zod'

const getWeather = tool(
  (input) => {
    console.log('TOOL -> getWeather -> input ->', JSON.stringify(input))
    const result = `It's always sunny in ${input.city}!`
    console.log('TOOL -> getWeather -> Result ->', result)
    return result
  },
  {
    name: 'get_weather',
    description: 'Get the weather for a given city',
    schema: z.object({
      city: z.string().describe('The city to get the weather for'),
    }),
  }
)

const model = getOllamaModel()

const agent = createAgent({
  model,
  tools: [getWeather],
})

// console.log(
//   await agent.invoke({
//     messages: [{ role: 'user', content: "What's the weather in Tokyo?" }],
//   })
// )

console.log('')

for await (const chunk of await agent.stream(
  { messages: [{ role: 'user', content: "What's the weather in Tokyo?" }] },
  { streamMode: 'messages' }
)) {
  const [step, content] = Object.entries(chunk)[0]
  process.stdout.write(content.content)

  // console.log(`chunk: ${JSON.stringify(chunk, null, 2)}`)

  // const [step, content] = Object.entries(chunk)[0]
  // console.log(`step: ${step}`)
  // console.log(`content: ${JSON.stringify(content, null, 2)}`)
}
console.log('')
