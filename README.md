# AI-DX

> [!WARNING]
> **This is a personal experiment, not a product.**
> I build AI-DX for myself, to try out ideas around AI chat and coding agents. The code is
> public so it can be read, but it is not meant for anyone else to use or run in production.
>
> - It is unfinished and changes without notice. Features may break or disappear.
> - There are no releases, no support and no promise that anything works.
> - It has not been through a security review. Do not expose it to the internet or to other users.
> - Code harnesses run coding CLIs on your machine with permission prompts turned off, so they can
>   edit files and run commands in a project without asking.

## What it is

A local, self-hosted chat app for experimenting with:

- **LLM providers:** chatting with models from Ollama, OpenAI, Azure OpenAI, Anthropic, Google,
  NVIDIA and other OpenAI-compatible APIs, with model lists synced from each provider.
- **Code harnesses:** driving coding CLIs (Claude Code, Codex, Gemini CLI, OpenCode, Cursor Agent)
  from the chat, and streaming their output, tool calls and sessions into the UI.
- **Projects:** grouping chats around a local folder that the harnesses work in.

Built with Bun, React 19, TypeScript, Tailwind CSS v4, shadcn/ui and Prisma on PostgreSQL. Chat
runs over a WebSocket. There is also an early Tauri desktop wrapper.

## Running it locally

If you still want to try it, expect rough edges. You need [Bun](https://bun.sh), PostgreSQL, and
any provider keys or harness CLIs you want to use.

```bash
bun install
cp .env.example .env          # set DATABASE_URL, a new APP_SECRET and any API keys
bun run prisma migrate dev
bun run seed
bun dev                        # client + server with hot reload
```

Other commands:

```bash
bun run dev:server   # server only
bun run build.ts     # production build (not `bun build`)
bun test:run         # tests, single run
bun run lint         # ESLint
docker-compose up -d # local Postgres (plus Adminer and Redis)
```

## Layout

| Path            | What                                          |
| --------------- | --------------------------------------------- |
| `src/index.tsx` | Client entry                                  |
| `src/server.ts` | Server entry                                  |
| `src/llm/`      | Providers, model sync and code harness runner |
| `prisma/`       | Database schema and migrations                |
| `doc/`          | Captured CLI output used to build the parsers |
| `src-tauri/`    | Desktop wrapper                               |

Coding conventions for contributors and AI agents are in [AGENTS.md](AGENTS.md).

## Contributions

This is a personal sandbox, so I'm not looking for pull requests or feature requests. Feel free to
read the code or fork it for your own experiments.
