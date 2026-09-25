# .opencode/ — OpenCode config for bolsa-trabajo (Joby)

Mirror of the legacy `.claude/` Claude Code config, adapted to OpenCode's idioms:

| Claude Code (`.claude/`) | OpenCode (`.opencode/`) |
|---|---|
| `settings.json` (PreToolUse hook) | `opencode.json` (root config) |
| `hooks/inject-rules.sh` | (skills replace path-based injection — descriptions let the agent pick the right one) |
| `docs/rules/*.md` (18 files) | `docs/rules/*.md` (reference) + `skills/<name>/SKILL.md` (on-demand) |
| `commands/*.md` (17 slash commands) | `commands/*.md` (same names → `/<name>` in TUI) |
| `agents/task-reviewer.md` | `agents/task-reviewer.md` |
| `templates/*.md` (8 files) | `templates/*.md` (verbatim) |

## Layout

```
.opencode/
├── opencode.json                 # root config (model, permissions, instructions)
├── AGENTS.md                      # project rules summary loaded via `instructions`
├── README.md                      # this file
├── docs/
│   └── rules/                     # 18 rule files (verbatim from .claude/, for reference)
├── skills/                        # 18 skills (one per rule, loaded on-demand)
│   └── <name>/SKILL.md
├── commands/                      # 17 custom commands (slash → TUI)
│   └── <name>.md
├── agents/                        # 1 custom agent
│   └── task-reviewer.md
└── templates/                     # 8 templates (verbatim from .claude/)
```

## How rules reach the agent

1. `AGENTS.md` is loaded into every session via `opencode.json` → `instructions`. It contains the
   stack summary and a "load on demand" map.
2. Each rule is also exposed as a **skill** in `skills/<name>/SKILL.md`. The agent sees all
   skill descriptions in the `<available_skills>` block and can `skill({ name: "..." })` to load
   the full content of any rule on demand.
3. Commands in `commands/<name>.md` become `/<name>` in the TUI. Each has YAML frontmatter
   (`description`, optional `agent` / `model`) and a body that becomes the prompt template.

## What's intentionally NOT ported

- **`hooks/inject-rules.sh`** — Claude Code's PreToolUse hook auto-injects rules on Edit/Write
  based on file path. OpenCode's plugin API (`tool.execute.before` in TypeScript) can replicate
  this, but it adds non-trivial complexity. Skills with clear descriptions are the
  idiomatic OpenCode equivalent — the agent picks the right one based on the task. If you
  need strict path-based auto-injection, write a `.opencode/plugins/inject-rules.ts` plugin
  (not included by default).
- **`settings.json`** — replaced by `opencode.json`.

## Adding a new rule

Create `.opencode/skills/<name>/SKILL.md` with YAML frontmatter (`name` lowercase-kebab +
`description` ≤1024 chars) and the rule body. Also add a copy to `.opencode/docs/rules/<name>.md`
for human reference, and update `.opencode/AGENTS.md`'s load map if the trigger is new.

## Adding a new command

Create `.opencode/commands/<name>.md` with YAML frontmatter (`description`, optional
`agent` / `model`) and the prompt body. Use `$ARGUMENTS`, `$1`, `$2`, etc. for inputs and
`!`command`` to inject shell output.

## Compatibility note

OpenCode reads `.claude/CLAUDE.md` and `.claude/skills/*/SKILL.md` as a fallback (set
`OPENCODE_DISABLE_CLAUDE_CODE=1` to opt out). The legacy `.claude/` config keeps working
without changes; `.opencode/` is the new canonical location for OpenCode-first sessions.