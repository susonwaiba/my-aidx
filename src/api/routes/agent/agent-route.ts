import { BunRequest } from 'bun'

export const agentRoute = {
  async POST(req: BunRequest) {
    return Response.json({
      message: 'hello',
    })
  },
}
