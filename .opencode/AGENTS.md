# AGENTS.md — bolsa-trabajo (Joby)

Project context for OpenCode. The detailed, per-area rules live in `.opencode/docs/rules/*.md`
and `.opencode/skills/<name>/SKILL.md` (loaded on demand via the `skill` tool). Start here for
the project's overall shape; load the skills below when you start working on a specific area.

## What this is

**Joby** — a job board ("bolsa de trabajo") for **UT Chetumal**, connecting students
(`ESTUDIANTE`) with companies (`EMPRESA`), administered by staff (`ADMIN`). It includes
AI-assisted CV building/import, OTP email verification, QR/smartwatch device linking, and
public shareable profiles/vacancies.

## Stack (ground truth)

- **Next.js 16 (App Router) + React 19 + TypeScript**, React Compiler enabled. Package manager:
  **npm** (there is a `package-lock.json`; do not use pnpm/yarn/bun).
- **Prisma 6** (PostgreSQL) — singleton client at `@/lib/prisma`; generated client at
  `src/generated/prisma`.
- **Server Actions** (`"use server"`, `src/actions/*`) for writes; async **Server Components** read
  Prisma directly; **Route Handlers** (`src/app/api/**/route.ts`) for AI/QR/device/cron.
- **Auth**: custom cookie session via `jose` HS256 (`session` cookie = `{ userId }`) +
  `bcryptjs`. `getSession()` / `createSession()` in `@/lib/session`. NOT NextAuth, NOT Supabase,
  NOT Firebase.
- **UI**: shadcn/ui (new-york) + Radix + Tailwind v4 + `cva` + `cn()` (`@/lib/utils`); icons
  `lucide-react`; toasts `sonner`; dark mode via `next-themes`.
- **Validation**: `zod` (+ `react-hook-form`). **Email**: Resend (`@/lib/mail`).
- **AI**: MiniMax / `@google/genai` from route handlers; usage logged to `prisma.aIUsageLog`.
- **Language**: **Spanish** (UI copy + domain vocabulary + DB fields). No i18n library.
- **Tests**: Vitest + Testing Library installed (`npm test`, `npm run test:coverage`); tests
  colocated as `*.test.ts(x)` under `src/**`. Playwright (e2e) is **not** set up; there is no
  CI test gate — `npm run build` + `npm run lint` are the type/lint gates.
- **Deploy**: **Vercel**. Merge to `main` → production; `develop` and every PR get a Preview.
- **Branches**: `main` is production; `develop` is the long-lived integration branch. Routine
  work on short-lived `feat/...` / `fix/...` / `refactor/...` branches; PRs target `develop`.
- `@/` alias → `src/`. Commands: `npm run dev` (port 3000), `npm run build`, `npm run lint`.

## Load rules on demand

Each rule is a **skill** the agent can load when relevant to the task. Their descriptions tell
you when each applies — load the matching `skill` before producing an edit. Quick map:

| Skill (load when…) | Path |
|---|---|
| Editing pages / layouts / route segments | `architecture`, `reactivity-loading` |
| Writing/editing a Server Action | `services`, `state-management`, `architecture` |
| Editing `.tsx` (any) | `react`, `ui`, `responsive` |
| Editing `src/app/api/**/route.ts` | `services`, `architecture`, `auth` |
| Editing `src/hooks/*` | `hooks`, `react` |
| Editing `src/lib/*` | `architecture` |
| Touching auth (login/registro/admin/session/middleware/recovery) | `auth` |
| Editing `prisma/schema.prisma` | `services` |
| Editing `*.test.ts(x)` / `*.spec.ts(x)` | `tests` |
| Making a commit / branch choice / PR | `git` |
| Naming things or shaping functions | `code-standards` |
| Designing UI / using tokens / components | `ui`, `design-system` |
| Styling for mobile / breakpoints / Sheet vs Dialog | `responsive` |
| Adding an HTTP route handler (AI/QR/device/cron) | `services` |
| Touching pagination / `searchParams` | `pagination` |
| Adding/changing UI copy | `i18n` |
| After the build/lint completes, before considering done | `lint` |
| Converting an HTML mockup under `scratch/` into React | `html-prototype`, `fidelity` |

For the full project rules index, see `.opencode/docs/rules/README.md`.

## Conventions

- Never commit secrets; build absolute URLs from `NEXT_PUBLIC_APP_URL` / `VERCEL_*`, not
  hardcoded hosts.
- Reuse `@/components/ui`; add missing primitives with `npx shadcn@latest add <name>`.
- Run `npm run lint` and `npm run build` before considering a change done; `npx prisma generate`
  after schema changes.
- Commits: **Conventional Commits** (`<type>(<scope>): <description>`), no AI attribution
  (see the `git` skill).