// import { Command } from '@tauri-apps/plugin-shell'
import { WebsocketData } from '@/types/websocket'
import { createServer } from '@/server'
import index from './index.html'

console.log('index.tsx -> process.argv ->', process.argv)
const server: Bun.Server<WebsocketData> = createServer({
  // Serve index.html for all unmatched routes.
  '/*': index,
})

console.log(`🚀 Server running at ${server.url}`)

// if (process.env.NODE_ENV === 'production') {
//   Command.sidecar('binaries/server')
//     .spawn()
//     .then((output) => {
//       console.log('node-server -> output ->', output)
//     })
//     .catch((err) => {
//       console.error('node-server -> err ->', err)
//     })
// }
