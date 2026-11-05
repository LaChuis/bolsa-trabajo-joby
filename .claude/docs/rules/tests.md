# Tests

Scope: testing policy for bolsa-trabajo and the conventions to follow when adding tests.

## Current state

**Vitest + Testing Library are installed** (`vitest.config.ts` + `vitest.setup.ts`; run with
`npm test` → `vitest run`, plus `test:watch` / `test:coverage`). Tests are colocated as
`*.test.ts` / `*.test.tsx` under `src/**` and cover pure `lib/` helpers and extracted components
(characterization tests written before each refactor). Playwright (e2e) is **not** set up yet, and
there is **no CI test gate** yet — `npm run build` (`next build`) plus `npm run lint` remain the
type/lint gates.

## Policy for new work

- **Prefer to add tests with new, non-trivial logic** — especially pure functions and server-side
  logic where a test is cheap and high-value: validation schemas (`zod`), `lib/` helpers
  (`vacanteEstatus`, `vacanteFechaLimite`, `perfilEstudiante`, `hash` encode/decode), and server
  actions' branching (auth/role checks, OTP cooldown, error paths).
- Tests should **assert real behavior** (success, error, edge/boundary), be **well-described**
  (`describe` names the unit; `it` states the expected behavior in plain Spanish/English), and follow
  Arrange → Act → Assert, one behavior per test. Coverage counters are a floor, not the goal.
- Adding tests to a change that has none is encouraged but not a hard blocker while there is no CI
  gate — don't claim a change is "tested" if it isn't.

## Tooling conventions

- **Unit / integration (functions, actions, components):** **Vitest** + `@vitest/coverage-v8` +
  `@testing-library/react` + `jsdom` (already installed). Colocate as `*.test.ts` / `*.test.tsx`
  under `src/**`. Mock Prisma and server actions at the boundary — don't hit a real database in unit
  tests.
- **PostgreSQL integration (`*.integration.test.ts`):** they run only with `JOBY_TEST_DATABASE_URL`
  pointing to a disposable loopback database, and are skipped otherwise. Run them with
  `npm run test:integracion`, which runs the files one at a time. They share that database, and
  `concurrencia.integration.test.ts` expects no active `TrabajoCierre` when it starts.
- **End-to-end (not set up yet):** when added, use **Playwright** against `npm run dev` (port 3000),
  covering the key flows per role (registro + OTP, login, publicar vacante, postularse, admin).

```jsonc
// package.json (scripts already present)
"scripts": { "test": "vitest run", "test:watch": "vitest", "test:integracion": "vitest run --no-file-parallelism .integration.test.", "test:coverage": "vitest run --coverage" }
```

## Summary

- Vitest + Testing Library installed (unit/component); no Playwright (e2e) and no CI test gate yet.
- `next build` + `eslint` remain the type/lint gates.
- New non-trivial logic: add meaningful, well-described tests; mock Prisma/actions at the boundary.
