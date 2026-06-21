# My Monthly Planner

A secure personal productivity platform combining monthly/daily planners, task management, scheduling, and analytics — built for real users.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, served at /api)
- `pnpm --filter @workspace/my-monthly-planner run dev` — run the frontend (port 26047, served at /)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — JWT signing key

## Demo Account

- Username: `demo` / Password: `demo123456`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS, Wouter (routing), React Query, Recharts, Framer Motion
- API: Express 5 + JWT auth (jsonwebtoken + bcryptjs) + Helmet + rate limiting
- DB: PostgreSQL + Drizzle ORM
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — Single source of truth for all API contracts
- `lib/db/src/schema/` — Database schema (users, tasks, categories, schedules, daily_goals)
- `artifacts/api-server/src/routes/` — Express route handlers (auth, tasks, categories, schedules, daily, reports, dashboard, search)
- `artifacts/api-server/src/middlewares/auth.ts` — JWT auth middleware + token signing
- `artifacts/my-monthly-planner/src/` — React frontend (pages, components, auth context)
- `lib/api-client-react/src/generated/` — Generated React Query hooks (do not edit)
- `lib/api-zod/src/generated/` — Generated Zod schemas (do not edit)

## Architecture decisions

- JWT tokens stored in localStorage; custom fetch in `lib/api-client-react/src/custom-fetch.ts` injects `Authorization: Bearer` header automatically
- All DB queries filter by `userId` — users can only ever access their own data
- Rate limiting on /auth/login and /auth/register (20 req/15 min) to prevent brute force
- OpenAPI-first contract: spec defines the shape, Orval generates both client hooks and server-side Zod schemas
- Reports are computed at query time from existing task/schedule data — no separate report storage

## Product

- **Dashboard**: Summary stats, productivity trend (30 days), category breakdown charts
- **Monthly Planner**: Calendar grid view with tasks per day; click to add/edit
- **Daily Planner**: Hourly schedule timeline, task list, goals & notes section
- **Tasks**: Full CRUD with priority tabs (High/Medium/Low), filters by status/category/date
- **Categories**: Custom categories with colors
- **Reports**: Daily and monthly productivity reports with charts
- **Global Search**: Searches across tasks, schedules, and notes
- **Settings**: Profile, password, dark mode, notifications

## Gotchas

- After any OpenAPI spec change, always run codegen before using updated hooks: `pnpm --filter @workspace/api-spec run codegen`
- After DB schema changes, rebuild lib declarations: `pnpm run typecheck:libs`, then run `pnpm --filter @workspace/db run push`
- The `zod` package in `api-server` is v3 — use `z.string().email()` not `z.email()`
- Never use `console.log` in server code — use `req.log` or the `logger` singleton from `lib/logger.ts`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
