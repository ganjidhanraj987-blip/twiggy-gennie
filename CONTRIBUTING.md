# Contributing & Git Conventions — Twiggy Genie

## Commit Message Format (Conventional Commits)

Use concise, atomic commits per roadmap step so git history clearly demonstrates engineering progression:

- `docs(phase-1): ...` — specifications, ADRs, PRD, README updates
- `chore(phase-2): ...` — monorepo setup, CI, linting, environments
- `feat(phase-5): ...` — new backend, MCP, agent, or UI functionality
- `fix(guardrails): ...` — policy/eval bug fixes paired with regression tests
- `test(security): ...` — unit, security, and Playwright E2E tests

## Engineering Standards Checklist

1. **Strict TypeScript** (`strict: true`, `noUncheckedIndexedAccess: true`) — zero untyped `any` in security paths.
2. **Shared Zod v3.24 schemas** in `packages/contracts` — validate every REST body, query, env var, and MCP tool argument.
3. **Structured Logging** via `@twiggy/shared` Pino options — never log raw passwords, cookies, Bearer JWTs, or API keys.
4. **Central Error Handling** — throw `AppError` with canonical `ERROR_CODES`; never return raw stack traces.
5. **Pre-commit check:** `pnpm ci:check` before pushing to `main`.
