
## Claude console model selector

```console
[suson@sws ]$ claude
 ▐▛███▜▌   Claude Code v2.1.91
▝▜█████▛▘  qwen3.5:9b · API Usage Billing
  ▘▘ ▝▝    ~/me/aidx

❯ /model

──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  Select model
  Switch between Claude models. Applies to this session and future Claude Code sessions. For other/previous model names,
   specify with --model.

    1. Default (recommended)  Use the default model (currently Sonnet 4.6) · $3/$15 per Mtok
    2. Sonnet (1M context)    Sonnet 4.6 for long sessions · $3/$15 per Mtok
    3. Opus (1M context)      Opus 4.6 with 1M context · Most capable for complex work
    4. Haiku                  Haiku 4.5 · Fastest for quick answers · $1/$5 per Mtok
  ❯ 5. qwen3.5:9b ✔           Custom model (qwen3.5:9b)

  ◐ Medium effort (default) ← → to adjust

  Enter to confirm · Esc to exit
```

## Codex console model selector


```console
[suson@sws ]$ codex
╭─────────────────────────────────────────────────╮
│ >_ OpenAI Codex (v0.118.0)                      │
│                                                 │
│ model:     qwen3.5:9b medium   /model to change │
│ directory: ~/me/aidx                            │
╰─────────────────────────────────────────────────╯

  Tip: New Build faster with Codex.


  Select Model and Effort
  Access legacy models by running codex -m <model_name> or in your config.toml

› 1. gpt-5.3-codex (default)  Latest frontier agentic coding model.
  2. gpt-5.4                  Latest frontier agentic coding model.
  3. gpt-5.2-codex            Frontier agentic coding model.
  4. gpt-5.1-codex-max        Codex-optimized flagship for deep and fast reasoning.
  5. gpt-5.2                  Latest frontier model with improvements across knowledge, reasoning and coding
  6. gpt-5.1-codex-mini       Optimized for codex. Cheaper, faster, but less capable.

  Press enter to select reasoning effort, or esc to dismiss.
```

## Gemini console model selector

```console

 ▝▜▄     Gemini CLI v0.36.0
   ▝▜▄
  ▗▟▀    Signed in with Google: susonwaiba@gmail.com /auth
 ▝▀      Plan: Gemini Code Assist for individuals /upgrade

╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
│ We're making changes to Gemini CLI that may impact your workflow.                                                      │
│ What's Changing: We are adding more robust detection of policy-violating use cases and restricting models for free     │
│ tier users.                                                                                                            │
│ How it affects you: If you need use of Gemini pro models you will need to upgrade to a supported paid plan.            │
│ Read more: https://goo.gle/geminicli-updates                                                                           │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀
 > /model manage
▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄
╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
│                                                                                                                        │
│ Select Model                                                                                                           │
│                                                                                                                        │
│ ● 1. gemini-3-flash-preview                                                                                            │
│   2. gemini-3.1-flash-lite-preview                                                                                     │
│   3. gemini-2.5-flash                                                                                                  │
│   4. gemini-2.5-flash-lite                                                                                             │
│                                                                                                                        │
│ Remember model for future sessions: false                                                                              │
│ (Press Tab to toggle)                                                                                                  │
│                                                                                                                        │
│ > To use a specific Gemini model on startup, use the --model flag.                                                     │
│                                                                                                                        │
│ (Press Esc to close)                                                                                                   │
│                                                                                                                        │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## Cursor agent console model selector

```console
[suson@sws ]$ agent


  Cursor Agent v2026.03.30-a5d3e17
  ~/me/aidx · main


 ┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
 │ → /model                                                                                                             │
 └──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
   → /model Auto
     /model Composer 2 Fast
     /model Composer 2
     /model Composer 1.5
     /model GPT-5.3 Codex Low
     /model GPT-5.3 Codex Low Fast
     /model GPT-5.3 Codex
     /model GPT-5.3 Codex Fast
     /model GPT-5.3 Codex High
     ↓ more below
```
