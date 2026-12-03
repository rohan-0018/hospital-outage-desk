# Hospital Outage Desk Coordination

A solo Build with Codex prototype for **Briar Lantern Hospital**, a fictional hospital. Report outages, assign responders, and track local recovery separately for every service and location in an incident. A responder records when a repair is ready. Staff at the affected location confirm whether it works locally.

## Run the demo

Use Node.js 22.13 or newer.

```sh
npm ci
npm run demo
```

Open the URL Vite prints. Choose **Start seeded drill** for the lab network and pharmacy lift incident, or **Start a drill** to report an outage from scratch. For a fresh browser role, open the invitation in a separate browser profile or private window. An invitation expires after 15 minutes and can be used once.

1. In the coordinator view, invite a responder and assign one of the seeded services.
2. In the responder view, acknowledge the assignment, post an update if needed, and mark the repair ready.
3. Invite ward staff for the affected location. Open that invitation in a fresh browser profile. Open the service and record the local check and its outcome.
4. Observe the coordinator's dashboard. Only the pair with a passing local check moves to verified. A failed check returns its pair to the responder and retains the history.

This Docker-free mode uses PGlite to run the same versioned PostgreSQL schema, workflow functions, and RLS on the local Vite server. It persists in the ignored `.demo-data/` directory. The server derives local test identities from random browser session tokens and refreshes records by polling once per second. Use the Supabase path below for Auth and Realtime.

## Run with Supabase

With Docker running, use `npm ci`, `npm run setup:local`, and then `npm run dev`. Setup starts the CLI stack and writes an ignored `.env.local` with local browser configuration if the file is absent. `.env.example` shows both placeholders. To deliberately discard local database changes and replay the migrations, run `npx supabase db reset --local`.

For hosting, apply `supabase/migrations/` to the Supabase project and enable anonymous sign-ins. Configure Realtime for private channels, and configure Auth rate limits for the expected public demo traffic. Set the two front-end environment variables before `npm run build` and serve `dist/`. Each visitor starts a separate 24-hour drill with its own records. Membership checks scope all queries and private refresh signals, while invitations allow another browser to join a specific drill and role. The hosted database needs a scheduled expired-drill cleanup job if pg_cron is unavailable.

## How chat works

Ask **What is still down?**, **Who owns the pharmacy lift repair?**, or **Which repairs are waiting for ward verification?** Chat rereads the same authorized snapshot as the dashboard and uses deterministic TypeScript rules and templates. Answers link to the pair and the timestamped source update where available. Unknown or ambiguous records get an explicit response. Repairs awaiting a ward check are unresolved. No AI service, API key, or chat write access is required.

When the connection drops, the desk labels the last received view as stale and disables new submissions. If a submission loses its confirmation in transit, check the record history after reconnecting before retrying.

## Verification commands

```sh
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

Playwright launches the demo with an ephemeral database and exercises separate browser contexts. With local Supabase running and `.env.local` configured, run `DRILL_TEST_BACKEND=supabase npm run test:e2e` to check the Supabase path. To test an already running instance, set `DRILL_TEST_URL` to the app URL.

## Challenge stages

1. Repository setup.
2. [Workflow discovery](docs/understand.md) and [prototype plan](docs/plan.md).
3. Prototype build.
4. Verification and demo.

See the [evidence log](docs/evidence.md) for completed checks and outstanding verification.
