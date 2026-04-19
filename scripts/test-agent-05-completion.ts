import { createCompletion } from '@/llm/completion'

createCompletion({
  model: 'qwen3.5:9b',
  messages: [{ role: 'user', content: 'Hi' }],
  // messages: [{ role: 'user', content: 'What current weather in Kathmandu?' }],
  // messages: [
  //   {
  //     role: 'user',
  //     content: 'check https://ui.shadcn.com/llms.txt and summarize',
  //   },
  // ],
  // onMessage: (val) => {
  //   // console.log('val ->', JSON.stringify(val._printableFields))
  //   process.stdout.write(
  //     '\n -> onMessage -->' + JSON.stringify(val._printableFields)
  //   )
  // },
  onFinalMessage: (val) => {
    console.log('final -> val ->', val._printableFields)
  },
}).finally(() => {
  console.log('Generation completed')
})
