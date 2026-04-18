# AGENTS.md

AI chat app: Bun, React 19, TypeScript, Tailwind v4, Prisma (PostgreSQL). WebSocket chat, code harnesses.

## Commands

```bash
bun dev              # Client + hot-reload
bun run dev:server    # Server only
bun run build.ts     # Production build (NOT 'bun build')
bun run lint         # ESLint
bun test            # Watch mode
bun test:run        # Single run
bun test:ui         # UI mode
bun run prisma migrate dev    # DB migrations
bun run seed        # Seed database
```

## Important Paths

| Alias          | Maps to         |
| -------------- | --------------- |
| `@/*`          | `./src/*`       |
| `@generated/*` | `./generated/*` |

## Entry Points

- **Client:** `src/index.tsx`
- **Server:** `src/server.ts`
- **Build:** `build.ts`

## Code Skills

Available (loaded automatically for relevant tasks): `tailwind`, `shadcn`, `react`, `react-hook-form`, `tanstack-query`, `typescript`, `vitest`, `shell`.

## WebSocket (`/ws`)

Chat via WebSocket only (not HTTP). Send `chat_message`, receive `message_stream*` events.

## Database

Prisma with PostgreSQL. Client in `generated/prisma`. Key models: `User`, `Chat`, `Message`, `Project`, `MessageTool`.

Always include `userId`. Soft delete via `deletedAt`.

## Style

- **TS:** Strict, no `any` (use `unknown`)
- **Tailwind:** v4, `@theme` in CSS
- **Components:** shadcn/ui
