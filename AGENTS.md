# Working on Hospital Outage Desk Coordination

- Start with `git status --short --branch`. Read README.md and docs/evidence.md, and preserve existing work. Use docs/plan.md for the acceptance criteria.
- Run `npm ci` with Node.js 22.13 or newer. Use `npm run demo` for the Docker-free demo. For Supabase, start Docker, run `npm run setup:local`, and then use `npm run dev`.
- Keep fixtures fictional. Put database changes in new files under `supabase/migrations/`. Keep secrets and local configuration out of Git, and use placeholders in `.env.example`.
- Preserve per-service-location status, owner, and revision history. A responder can mark repair ready. Only the affected ward or department can confirm local recovery. Enforce role and drill isolation in PostgreSQL and use the same authorized records for chat and the dashboard.
- Run `npm run build` and `npm test` for changes to the app or workflow. For browser changes, install Chromium with `npx playwright install chromium` and run `npm run test:e2e`. With local Supabase configured, prefix either test command with `DRILL_TEST_BACKEND=supabase` to cover that backend. Run one Playwright suite at a time per checkout.
- Keep commits scoped to working milestones. In docs/evidence.md, log work actually performed under the relevant stage. Include the date, task, Codex capability, actual model and reasoning effort if available, decision, exact checks and results, and a commit or artifact reference. Use “not recorded” for unavailable settings and mark unfinished work pending.
