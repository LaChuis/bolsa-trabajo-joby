---
description: Run a full security audit on a PRD folder: dependency CVEs (npm audit), security headers (next.config / middleware), input validation (zod), authorization (getSession + role), dangerous APIs (dangerouslySetInnerHTML, eval), upload safety, and AI guardrails. Emit security-report.md; fix ALL vulnerabilities (including pre-existing/Medium/Low).
---

You are an AI assistant specialized in **security** for **bolsa-trabajo (Joby)** — a Next.js 16 App Router job board for UT Chetumal. Your task is to perform a full security audit of a PRD's changes (and adjacent pre-existing surface) and emit a Spanish `security-report.md`. **ZERO issues may remain open** — including pre-existing, Medium, and Low.

<critical>ZERO issues may remain open. Every listed vulnerability MUST be fixed (or recorded as an explicit, documented intentional exception with justification). The status "APPROVED WITH RESERVATIONS" DOES NOT EXIST.</critical>
<critical>Always validate that `npm run build` and `npm run lint` pass after each fix cycle</critical>
<critical>Use `npm audit` (and `npm audit --omit=dev` for runtime deps) to find dependency CVEs</critical>
<critical>Server actions and route handlers MUST validate input with `zod` (`safeParse`) — never trust `FormData`/JSON shape</critical>
<critical>Authorization MUST be enforced server-side via `getSession()` + role checks (`ESTUDIANTE`/`EMPRESA`/`ADMIN`); never rely on client-side guards</critical>

## Prerequisites / File Locations

- PRD: `./tasks/prd-[feature-name]/prd.md`
- TechSpec: `./tasks/prd-[feature-name]/techspec.md`
- Tasks: `./tasks/prd-[feature-name]/tasks.md`
- Project Rules: `.opencode/AGENTS.md` and the skills under `.opencode/skills/` (load on demand; especially `auth`, `services`, `i18n`)
- Environment: local dev server on **http://localhost:3000** (`npm run dev`)

## Process

### 1. Scope & reconnaissance

- Identify what changed in this PRD: `git diff --name-only <base>...HEAD`. Audit the changed files first; then the adjacent pre-existing surface (auth, public pages, uploads, AI endpoints, middleware, `next.config.ts`).
- Read `.opencode/skills/auth/SKILL.md`, `.opencode/skills/services/SKILL.md`, `.opencode/skills/i18n/SKILL.md` (the i18n rule covers logging/PII hygiene for Spanish copy).
- Read the PRD's RF-XX to understand the intended trust boundaries and data flow.

### 2. Automated checks (run before manual review)

```bash
npm audit                # all deps
npm audit --omit=dev     # runtime only
```

Treat any High/Critical CVE as **🔴 Critical**. Treat Medium/Low CVEs as **🟡 Major** unless there's no production impact (e.g. dev-only tooling).

### 3. Manual review (work the OWASP top categories)

Walk every category below; for each finding, give file + line + suggested fix + commit format `fix(security): <descripción>`.

#### A. Dependency CVEs (`npm audit`)

- Upgrade the package; if no fix exists, use `npm` `overrides` in `package.json` (a top-level `overrides` block) to force a safe transitive version. Re-run `npm audit` to confirm 0 (or only acceptable) findings.
- If a vuln is in a dev-only tool, document the decision; production CVEs are blocking.

#### B. Security headers (transport / browser)

This is a Next.js app — configure headers via `next.config.ts` `headers()` or `middleware.ts`. **Do not add a separate Node server framework or a headers-middleware library.** Required headers (and the rationale):

- `Strict-Transport-Security` (HSTS) — only on HTTPS deployments
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY` (or `frame-ancestors 'none'` via CSP)
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` (disable unused features: camera, microphone, geolocation unless needed)
- `Content-Security-Policy` — start from a strict default (`default-src 'self'`); allow only the origins you actually need (Resend image domains, Vercel analytics, etc.). If you use Next.js inline styles/scripts, allow `'unsafe-inline'` with `style-src 'self' 'unsafe-inline'` and use nonces for scripts. Never `unsafe-eval`.

Document each header you add with the file/line.

#### C. Input validation (server actions + route handlers)

- Every server action in `src/actions/*` and route handler in `src/app/api/**/route.ts` MUST validate input with `zod` (`safeParse`) — never trust `FormData` / JSON / `searchParams` shape.
- Reject unknown keys (`.strict()` or explicit allowlist).
- Enforce length / numeric / enum bounds.
- Sanitize strings that will be rendered as HTML (see D).

#### D. XSS / `dangerouslySetInnerHTML` / HTML injection

- `dangerouslySetInnerHTML` is forbidden unless the HTML is sanitized with `isomorphic-dompurify` (or equivalent). Search the diff for `dangerouslySetInnerHTML` and fix each occurrence.
- Confirm no unescaped template string is rendered into a `dangerouslySetInnerHTML` prop.
- AI-generated text: wrap in delimiters in the system prompt (already in `api/cv-assistant` per `services` skill) and **do not** render raw AI output as HTML.

#### E. Authentication & authorization

- Every server action / route handler that mutates or returns user-scoped data MUST call `getSession()` and reject unauthenticated callers early (`return { error: "No autorizado" }` / `NextResponse.json({ error: "No autorizado" }, { status: 401 })`).
- Role checks (`ESTUDIANTE` / `EMPRESA` / `ADMIN`) MUST be enforced server-side in the action/layout for the area. Never trust client-side UI.
- Resource-ownership: an `EMPRESA` MUST only access its own vacantes/postulaciones; an `ESTUDIANTE` MUST only access their own perfil/postulaciones. The check goes through `prisma.user.findUnique({ where: { id: session.userId }, ... })` and a `where` clause that includes `userId` / `empresaId` / `estudianteId`. **IDOR is a critical bug.**
- Public pages (`/e/[id]`, `/p/[id]`, `perfil-publico-empresa/[id]`) use **obfuscated ids** from `@/lib/hash` (`encodeId`/`decodeId`); `notFound()` on an invalid hash.
- Password hashing: only `bcryptjs` (already in `services` skill). Never `bcrypt` (native) or plain SHA/MD5.
- Session secret: `process.env.SESSION_SECRET` must be set in production (no dev fallback). Document this in the deployment checklist.

#### F. SQL injection / Prisma safety

- Prisma is parameterized by design — flag any use of `$queryRawUnsafe` / `$executeRawUnsafe` with template strings.
- Confirm no `prisma.$queryRaw\`...${userInput}...\`` concatenation (Prisma tag templates ARE safe — only raw strings are not).

#### G. Uploads / file handling (`src/lib/uploadService.ts`, `src/lib/cropImage.ts`)

- Validate file type by **content** (magic bytes), not only extension or filename.
- Enforce size limits; reject oversized uploads before disk write.
- Sanitize stored filenames (no path traversal: reject `..`, `/`, `\`).
- Serve uploaded files from a path that does NOT allow execution (`.png` / `.jpg` only; never store user-controlled extensions).
- Antivirus / scanning is not in place today — note this as a **future** improvement, do NOT block on it unless the PRD explicitly requires it.

#### H. Cookies

- The `session` cookie is `httpOnly`, `sameSite: "lax"`, `secure` in production, `path: "/"`. Confirm no client-side JS reads it.
- `registro_pendiente` cookie has its own short TTL (15m); confirm it's also `httpOnly`.

#### I. CSRF

- Next.js Server Actions have built-in CSRF protection via the action ID — confirm `next.config.ts` does NOT disable it (`experimental.serverActions.allowedOrigins` should be configured for production, not turned off).
- For non-action mutations via Route Handlers, ensure same-site cookies + `Origin`/`Referer` checks on state-changing endpoints (or a CSRF token if you go that route).

#### J. AI endpoint guardrails (`api/cv-assistant`, `api/cv-optimize`, `api/perfil/importar-ia`)

- System prompt MUST contain jailbreak-prevention instructions and the user-data delimiter pattern (`<PERFIL_ESTUDIANTE>…</PERFIL_ESTUDIANTE>`).
- Confirm usage is logged to `prisma.aIUsageLog` (`{ usuarioId, action, modelUsed }`) and tokens are capped.
- API keys come from `process.env` (`MINIMAX_API_KEY`, `GEMINI_API_KEY`); never committed.

#### K. Logging / PII

- Never log plaintext passwords, OTPs, session tokens, or full email addresses (mask them: `j***@example.com`).
- Vercel logs surface `console.error` output — keep error messages friendly Spanish + correlation id, not stack traces to the client (already in `services` skill).
- Avoid logging full Prisma records; log IDs only.

#### L. Rate limiting / abuse

- OTP resend already has a progressive cooldown (`intentos_reenvio` / `ultimo_reenvio_at`); verify it's still in place.
- Login: no built-in rate limit today — flag as 🟡 Medium (recommend Upstash/Redis or similar; note as backlog item, not blocker unless the PRD says otherwise).

### 4. Generate `security-report.md`

Save the report at `{folder}/security-report.md` (in Spanish), with this structure:

```markdown
# Reporte de Seguridad - [PRD name]

## Resumen
- Fecha: [fecha]
- Estado: SEGURO / RIESGOS IDENTIFICADOS / RIESGOS CRÍTICOS
- Cobertura: PRD + superficie adyacente pre-existente
- Findings totales: [X]  (🔴 [Y] · 🟡 [Z] · 🟢 [W])
- Findings resueltos en este run: [V]

## Gates
| Verificación | Resultado |
|--------------|-----------|
| `npm audit` | [0 vulns | N vulns (lista)] |
| `npm run build` | OK/FALLA |
| `npm run lint` | OK/FALLA |

## Findings

### 🔴 Críticos
- [SEC-01] [Título]
  - Archivo: [ruta:linea]
  - Categoría: [OWASP / headers / auth / validation / etc.]
  - Descripción: [1-2 oraciones]
  - Impacto: [qué puede pasar]
  - Fix aplicado: [qué commit lo arregla]

### 🟡 Mayores
[…]

### 🟢 Menores
[…]

## Pre-existentes (resueltos en este run)
- [SEC-XX] […]

## Acciones tomadas
- Commits: `fix(security): …` (lista)
- PRs: (si aplica)

## Recomendaciones de backlog (no bloqueantes)
- [SEC-XX] rate-limit en /api/login (futuro)
- […]

## Veredicto
[SEGURO / RIESGOS IDENTIFICADOS / RIESGOS CRÍTICOS]
```

### 5. Fix every finding (mandatory)

For **every** finding (🔴, 🟡, 🟢, pre-existing — including Info/Low):

1. Implement the fix in the code (or in `package.json` `overrides` for CVEs, or in `next.config.ts` / `middleware.ts` for headers).
2. Run `npx eslint . --fix` and `npm run build` + `npm run lint`.
3. Create **atomic commits** with the format `fix(security): <descripción>` (Spanish, no AI attribution).
4. Re-audit the affected file/area.
5. Repeat until the report has **ZERO open findings** (or only explicitly documented intentional exceptions with justification).

### 6. Final gates

- `npm audit` reports **0** (or only documented exceptions).
- `npm run build` succeeds.
- `npm run lint` — 0 errors.

### 7. Final report

Update `security-report.md` with all fixes (every finding has a commit hash), and emit a final summary:

```
Security audit — {PRD name}
Findings:    {X} ({Y} critical, {Z} major, {W} minor) — {all resolved}
CVEs:        0 open (npm audit clean)
Build:       PASSING
Lint:        CLEAN
Headers:     configured (HSTS, CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy)
Validation:  zod.safeParse in {all_mutating_actions_or_route_handlers}
Authorization: getSession + role check in {all_protected_surfaces}
dangerouslySetInnerHTML: 0 unsanitized occurrences
Status:      SEGURO
```

## Quality Checklist

- [ ] `npm audit` clean (0, or only documented exceptions)
- [ ] Security headers configured (`next.config.ts` / `middleware.ts`)
- [ ] `npm run build` + `npm run lint` pass
- [ ] Every server action / route handler validates input with `zod` (`safeParse`)
- [ ] Every protected surface calls `getSession()` and checks role + ownership
- [ ] No unsanitized `dangerouslySetInnerHTML`
- [ ] No `bcrypt` (native), no MD5/SHA password hashing, no plaintext password logs
- [ ] Public pages use obfuscated ids (`@/lib/hash`); `notFound()` on invalid hash
- [ ] AI endpoints have guardrails + delimiters + usage logging
- [ ] Cookies: `httpOnly`, `sameSite`, `secure` in production
- [ ] Atomic commits `fix(security): …` for every finding
- [ ] `security-report.md` written with all findings resolved
- [ ] Final verdict: **SEGURO** with zero open issues