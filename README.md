# Hospital Outage Desk Coordination

A repair can be ready at the source while a ward still cannot use the service. When several locations are affected, a single incident status can hide which services remain down, who owns them, and what the next shift should check.

This solo Build with Codex prototype gives **Briar Lantern Hospital**, a fictional hospital, one record per affected service and location. The operations desk assigns and tracks response work. Responders acknowledge assignments and post repair updates. Staff at the affected location record a passing or failed local check. A passing local check verifies only that service-location pair.

| User | Main tasks |
| --- | --- |
| Outage coordinator | Review unresolved services, assign responders, and hand over the latest confirmed updates. |
| Ward or department staff | Report an outage at their location and verify local recovery. |
| Responder | Acknowledge assigned work, record progress, and request local verification when a repair is ready. |

## Challenge release

Use the [v0.2.0 Docker-free source release](https://github.com/rohan-0018/hospital-outage-desk/releases/tag/v0.2.0) for the Shift handoff and evening drill. From a Git clone, run `git switch --detach v0.2.0` and follow the quick start. From the release page, download and extract the source archive, then run the same commands in the extracted directory.

[Earlier v0.1.1 release](https://github.com/rohan-0018/hospital-outage-desk/releases/tag/v0.1.1) · [Evidence pack](docs/evidence.md)

## Quick start and demo access

Install Node.js **22.13 or newer**. From the repository root, run:

```sh
npm ci
npm run demo
```

Open the local URL printed by Vite, usually `http://127.0.0.1:5173`. Choose **Start seeded drill** to open the lab network and pharmacy lift incident as the coordinator. Choose **Start a drill** to begin with an empty desk. The demo runs locally without Docker, a Supabase account, or a paid AI key.

Use **Invite drill staff** to generate a responder or location-specific staff link. Open it in a separate browser profile or private window and select **Accept invitation**. Use a fresh private session for each role if your browser shares storage across private windows. Links expire after 15 minutes and can be used once. Drills expire after 24 hours.

## Evening shift handoff

Choose **Evening shift handoff**, read the task, and select **Start timer** when ready. Use Shift handoff and the linked records to enter each unresolved service, location, assigned responder, and next action. **Submit handoff** stops the timer and reveals the score and answer key. **New evening drill** starts a fresh attempt with the same fictional checkpoint. The [manual baseline guide](docs/understand.md#comparable-evening-handoff-baseline) provides a packet and scoring instructions for facilitators.

## 90-second walkthrough

Before the 90 seconds, choose **Start seeded drill**. Invite a responder and **Ward staff → Lab** into separate browser sessions. Assign the Lab network and Pharmacy lift to the responder. In the responder session, acknowledge both assignments and mark both repairs ready with a note. Keep the coordinator and Lab sessions open.

| Time | What to show |
| --- | --- |
| 0–25 s | Open **Shift handoff** as coordinator. Show the two unresolved rows, their locations and assigned responder, and the next actor on each row. Both repairs are ready for local verification. |
| 25–55 s | In the second browser, open **Lab network** as Lab staff. Enter “The lab terminal can reach the scheduling service” and choose **Confirm local recovery**. Return to the coordinator view and observe Lab network leave the unresolved list without a reload. |
| 55–90 s | In **Ask the outage desk**, ask **Who needs to act next on the pharmacy lift, and why?** The answer identifies Pharmacy staff for the local check. Select **Source update** to open the responder’s timestamped repair-ready note. |

For the separate scored exercise, choose **Evening shift handoff** from the desk or launch screen.

## Architecture

- **Web client** uses React, TypeScript, and Vite. The dashboard, reporting and verification forms, incident history, and chat share a drill-scoped snapshot.
- **Database** uses PostgreSQL. An incident contains service-location pairs with independent owners, statuses, and versioned event histories. Versioned [Supabase migrations](supabase/migrations/) define role checks, row-level security, transaction boundaries, and refresh signals. Writes check the expected revision to catch competing updates.
- **Local demo** runs the same migrations and permissions in PGlite behind the Vite server. Data persists in ignored `.demo-data/`. The demo uses local session tokens and polls approximately once per second.
- **Supabase mode** uses Supabase Auth and PostgreSQL, with private Realtime refresh signals. Each visitor gets a separate drill, and an invitation grants one role in that drill. A reconnect reloads authorized records.

### Run with Supabase

With Docker running, use:

```sh
npm ci
npm run setup:local
npm run dev
```

Setup starts the local Supabase stack and creates ignored `.env.local` with the local URL and publishable key if the file is absent. [.env.example](.env.example) lists the variables. To deliberately discard local database changes and reapply migrations, use `npx supabase db reset --local`.

For a hosted instance, apply the migrations, enable anonymous sign-ins, configure private Realtime channels and Auth rate limits, and provide the browser configuration before `npm run build`. Serve `dist/` from a static host. Configure scheduled expired-drill cleanup if pg_cron is unavailable.

## Chatbot behavior

The assistant is read-only. Each question fetches the authorized snapshot used by the dashboard and uses the Shift handoff rules to identify the next action. Try **What changed since 2 pm?**, **Which open items have no assigned responder?**, or **Who needs to act next on the pharmacy lift, and why?**

A time without a date uses the drill’s start date in the browser’s timezone. The answer shows the interval after the cutoff through the server read time. Each result links to its service and, when available, its timestamped update. Ask **Show the evidence behind that answer** to see who recorded the cited updates. The assistant asks for a location when a service reference is ambiguous and withdraws answers when the visible records change. The demo uses no model service or API key.

## Tests

```sh
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

Vitest checks workflow rules, permissions, competing updates, and demo database persistence. Playwright launches the demo with an ephemeral database for browser, keyboard, reconnect, and isolation checks. Run browser suites one at a time in the same checkout.

With Supabase running and `.env.local` configured, run:

```sh
DRILL_TEST_BACKEND=supabase npm test
DRILL_TEST_BACKEND=supabase npm run test:e2e
```

The [GitHub Actions workflow](.github/workflows/ci.yml) runs the production build, Vitest, and the full Chromium demo suite on pushes and pull requests. The browser suite includes the lab and pharmacy partial-recovery regression. The Supabase commands above exercise the local Supabase stack separately.

Set `DRILL_TEST_URL` to test an already running app. See the [workflow tests](tests/workflow.test.ts), [browser tests](tests/recovery.spec.ts), and [evidence log](docs/evidence.md).

## Prototype limitations

- The prototype uses fictional data for one hospital and simulated staff identities. It is for drills and demonstrations. Clinical use, staff identity integrations, and hospital production readiness have yet to be validated.
- Chat supports a limited set of outage questions. Its responses depend on recorded updates and the viewer’s permissions.
- The desk labels cached data stale when disconnected and pauses new submissions. An unconfirmed submission may have reached the server. Check its history after reconnecting before retrying.
- Interviews, the timed handoff baseline, physical-device checks, and screen-reader checks remain pending. See the [interview guide](docs/understand.md) and [prototype plan](docs/plan.md).
