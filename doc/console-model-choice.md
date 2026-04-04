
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
[suson@sws ]$ agent models
Available models

auto - Auto
composer-2-fast - Composer 2 Fast  (current, default)
composer-2 - Composer 2
composer-1.5 - Composer 1.5
gpt-5.3-codex-low - GPT-5.3 Codex Low
gpt-5.3-codex-low-fast - GPT-5.3 Codex Low Fast
gpt-5.3-codex - GPT-5.3 Codex
gpt-5.3-codex-fast - GPT-5.3 Codex Fast
gpt-5.3-codex-high - GPT-5.3 Codex High
gpt-5.3-codex-high-fast - GPT-5.3 Codex High Fast
gpt-5.3-codex-xhigh - GPT-5.3 Codex Extra High
gpt-5.3-codex-xhigh-fast - GPT-5.3 Codex Extra High Fast
gpt-5.2 - GPT-5.2
gpt-5.3-codex-spark-preview-low - GPT-5.3 Codex Spark Low
gpt-5.3-codex-spark-preview - GPT-5.3 Codex Spark
gpt-5.3-codex-spark-preview-high - GPT-5.3 Codex Spark High
gpt-5.3-codex-spark-preview-xhigh - GPT-5.3 Codex Spark Extra High
gpt-5.2-codex-low - GPT-5.2 Codex Low
gpt-5.2-codex-low-fast - GPT-5.2 Codex Low Fast
gpt-5.2-codex - GPT-5.2 Codex
gpt-5.2-codex-fast - GPT-5.2 Codex Fast
gpt-5.2-codex-high - GPT-5.2 Codex High
gpt-5.2-codex-high-fast - GPT-5.2 Codex High Fast
gpt-5.2-codex-xhigh - GPT-5.2 Codex Extra High
gpt-5.2-codex-xhigh-fast - GPT-5.2 Codex Extra High Fast
gpt-5.1-codex-max-low - GPT-5.1 Codex Max Low
gpt-5.1-codex-max-low-fast - GPT-5.1 Codex Max Low Fast
gpt-5.1-codex-max-medium - GPT-5.1 Codex Max
gpt-5.1-codex-max-medium-fast - GPT-5.1 Codex Max Medium Fast
gpt-5.1-codex-max-high - GPT-5.1 Codex Max High
gpt-5.1-codex-max-high-fast - GPT-5.1 Codex Max High Fast
gpt-5.1-codex-max-xhigh - GPT-5.1 Codex Max Extra High
gpt-5.1-codex-max-xhigh-fast - GPT-5.1 Codex Max Extra High Fast
gpt-5.4-high - GPT-5.4 1M High
gpt-5.4-high-fast - GPT-5.4 High Fast
gpt-5.4-xhigh-fast - GPT-5.4 Extra High Fast
claude-4.6-opus-high-thinking - Opus 4.6 1M Thinking
gpt-5.4-low - GPT-5.4 1M Low
gpt-5.4-medium - GPT-5.4 1M
gpt-5.4-medium-fast - GPT-5.4 Fast
gpt-5.4-xhigh - GPT-5.4 1M Extra High
claude-4.6-sonnet-medium - Sonnet 4.6 1M
claude-4.6-sonnet-medium-thinking - Sonnet 4.6 1M Thinking
claude-4.6-opus-high - Opus 4.6 1M
claude-4.6-opus-max - Opus 4.6 1M Max
claude-4.6-opus-max-thinking - Opus 4.6 1M Max Thinking
claude-4.5-opus-high - Opus 4.5
claude-4.5-opus-high-thinking - Opus 4.5 Thinking
gpt-5.2-low - GPT-5.2 Low
gpt-5.2-low-fast - GPT-5.2 Low Fast
gpt-5.2-fast - GPT-5.2 Fast
gpt-5.2-high - GPT-5.2 High
gpt-5.2-high-fast - GPT-5.2 High Fast
gpt-5.2-xhigh - GPT-5.2 Extra High
gpt-5.2-xhigh-fast - GPT-5.2 Extra High Fast
gemini-3.1-pro - Gemini 3.1 Pro
gpt-5.4-mini-none - GPT-5.4 Mini None
gpt-5.4-mini-low - GPT-5.4 Mini Low
gpt-5.4-mini-medium - GPT-5.4 Mini
gpt-5.4-mini-high - GPT-5.4 Mini High
gpt-5.4-mini-xhigh - GPT-5.4 Mini Extra High
gpt-5.4-nano-none - GPT-5.4 Nano None
gpt-5.4-nano-low - GPT-5.4 Nano Low
gpt-5.4-nano-medium - GPT-5.4 Nano
gpt-5.4-nano-high - GPT-5.4 Nano High
gpt-5.4-nano-xhigh - GPT-5.4 Nano Extra High
grok-4-20 - Grok 4.20
grok-4-20-thinking - Grok 4.20 Thinking
claude-4.5-sonnet - Sonnet 4.5 1M
claude-4.5-sonnet-thinking - Sonnet 4.5 1M Thinking
gpt-5.1-low - GPT-5.1 Low
gpt-5.1 - GPT-5.1
gpt-5.1-high - GPT-5.1 High
gemini-3-flash - Gemini 3 Flash
gpt-5.1-codex-mini-low - GPT-5.1 Codex Mini Low
gpt-5.1-codex-mini - GPT-5.1 Codex Mini
gpt-5.1-codex-mini-high - GPT-5.1 Codex Mini High
claude-4-sonnet - Sonnet 4
claude-4-sonnet-1m - Sonnet 4 1M
claude-4-sonnet-thinking - Sonnet 4 Thinking
claude-4-sonnet-1m-thinking - Sonnet 4 1M Thinking
gpt-5-mini - GPT-5 Mini
kimi-k2.5 - Kimi K2.5

Tip: use --model <id> (or /model <id> in interactive mode) to switch.
```
