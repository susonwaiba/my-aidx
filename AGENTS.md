# AGENTS.md

Full-stack AI chat application built with Bun, React, TypeScript, and Tailwind CSS. Features real-time streaming chat with AI models (OpenAI/Anthropic), project-based conversations, MCP integration, and Docker containerization.

---

## Commands

```bash
bun dev              # Start hot-reload development server
bun start            # Run production build
bun run build.ts     # Build for production (outputs to dist/)
bun run build.ts --minify --outdir=dist  # Minified build
bun run lint         # Lint codebase
bun run lint:fix     # Auto-fix lint issues
bun test             # Watch mode
bun test:run          # Single run
bun test:ui           # Browser UI
bun run prisma migrate dev  # Run Prisma migrations
bun run prisma studio      # Open Prisma Studio (GUI)
bun run seed                 # Seed database
bun run prettier --write .  # Format all files
DEBUG=* bun dev             # Enable verbose logging
```

---

## Architecture

### Project Structure

```
src/
├── api/                      # API routes and services
│   ├── lib/
│   │   ├── auth.ts           # Authentication/authorization
│   │   ├── db.ts             # Prisma client
│   │   └── llm/              # Old LLM integration (in future we will remove this dir)
│   ├── routes/               # API endpoints (chats, messages, projects, prompts, session)
│   └── services/             # Business logic
├── components/
│   ├── chat-ui/              # Chat-specific UI
│   ├── chat-layout/          # Main chat layout
│   ├── chat-sidebar/         # Sidebar components
│   ├── layouts/              # Root layouts (guest, auth)
│   ├── prompt-kit/           # AI interaction UI elements
│   ├── settings/             # Settings UI
│   └── ui/                   # shadcn/ui components
├── context/                  # React Context providers
├── hooks/                    # Custom React hooks
├── lib/
│   ├── errors.ts             # Custom error classes
│   ├── tanstack-query.ts     # Query client setup
│   └── zod/                  # Zod validation schemas
├── llm/                      # LLM services and tools
├── routes/                   # React Router files
└── types/                    # TypeScript types
```

### Database Schema (Prisma)

Key models: **User** (authentication, profiles, roles), **Chat** (conversation containers), **Message** (AI responses with content, reasoning, tool calls, token usage), **Project** (workspace contexts with system prompts), **Prompt** (reusable templates), **CoderWorkspace** (codespaces integration).

### LLM Integration

Supports OpenAI, Anthropic Claude, and Azure OpenAI. Tool calling via built-in tools (terminal, file ops, test runner) and MCP-based tools (filesystem, language server, knowledge graph).

### Chat transport

- **WebSocket** (`/ws`): primary path for sending messages, streaming assistant output, cancel, regenerate, and related chat actions (`src/api/lib/websocket/`).
- **REST**: `GET /api/chats` (list chats, load messages for TanStack Query), `POST /api/chats/fork` and fork listing — not used for generation.
- **First-party only**: there are no supported external HTTP clients for chat generation; do not reintroduce `POST`/`DELETE` on `/api/chats` for that purpose.

---

## Code Style

### TypeScript

- **Strict mode**: No `any` types; use `unknown` when type is truly unknown
- **Explicit return types** on exported functions
- **No implicit returns**: Always use explicit `return` statements
- **Path aliases**: Use `@/` for imports from `src/`; no relative imports

### Naming Conventions

| Type             | Convention  | Example                           |
| ---------------- | ----------- | --------------------------------- |
| Components       | PascalCase  | `ChatInput`, `MessageItem`        |
| Functions/Vars   | camelCase   | `getUser`, `isLoading`            |
| Constants        | UPPER_SNAKE | `MAX_RETRIES`, `DEFAULT_MODEL`    |
| Types/Interfaces | PascalCase  | `User`, `ChatMessage`             |
| File names       | kebab-case  | `chat-input.tsx`, `llm-config.ts` |

### Components

```typescript
interface Props {
  title: string
  onSubmit: () => void
}

export function Component({ title, onSubmit }: Props) {
  // Functional only, no class components
  // Always handle loading/error states
}
```

### API Routes

```typescript
export const route = {
  async POST(req: Request) {
    try {
      const currentUser = await getCurrentUser(req)
      const { data } = await req.json()

      if (!data) {
        return Response.json({ error: 'Data required' }, { status: 400 })
      }

      const result = await db.resource.create({
        data: { ...data, userId: currentUser.id },
      })

      return Response.json(result, { status: 201 })
    } catch (error) {
      console.error('Route error:', error)
      return Response.json({ error: 'Internal server error' }, { status: 500 })
    }
  },
}
```

### Error Handling

Use custom error classes from `src/lib/errors.ts`: `BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `InternalServerError`.

### State Management

- **React Context + useReducer** for global state
- **useState** for component-specific state
- **TanStack Query** for server state (caching, refetching)
- **Discriminated unions** for action types

### Database (Prisma)

- **Always include `userId`**: Resources belong to users
- **Use transactions** for multiple writes
- **Soft delete pattern**: Use `deletedAt` for soft deletes
- **Index frequently queried columns**: `deletedAt`, `createdAt`, `userId`

### Validation (Zod)

Define schemas for all user inputs. Generate TypeScript types with `z.infer<typeof schema>`.

### Styling

- **Tailwind CSS v4** for all styling
- **shadcn/ui components** from `src/components/ui/`
- **Class merging** with `cn()` utility: `cn('base', condition && 'active', className)`

---

## Key Patterns

### Chat streaming (WebSocket)

Assistant output arrives as WebSocket messages (for example `message_stream`, `message_stream_start`, `message_stream_end`). The client sends `chat_message` with `message`, `model`, optional `chatId` / `projectId`, and `config`. See `src/hooks/use-web-socket.ts`, `src/context/web-socket.tsx`, and `src/api/lib/websocket/websocket-handlers/dispatch.ts`.

### Cancellation

Stop generation by sending `cancel_generation` with the **chat id** (server aborts the active run for that chat). See `handleCancelGeneration` in `src/api/lib/websocket/websocket-handlers/chat-generation-handlers.ts`.

---

## Security

- All API routes require session cookies
- Always verify `userId` matches current user
- Validate all inputs with Zod
- No secrets in code; use environment variables

---

## Performance

- **Debounce inputs**: 300-500ms for search/filter
- **Virtual scrolling** for long message lists
- **TanStack Query caching** with appropriate stale times
- **Database indexes** on frequently queried columns

---

## Environment Variables

Required in `.env`: `DATABASE_URL`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `APP_KEY`, `APP_SECRET`

---

## Reference

- `.cursor/rules/project-chat-rule.mdc` - Detailed chat/streaming patterns
- `eslint.config.js` - ESLint configuration
