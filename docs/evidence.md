# Build with Codex evidence log

All entries below are dated 2026-12-04. Commit IDs can be inspected with `git show <id>`.

## Understand

Interview guide and manual baseline prepared. Interviews and timed baseline are pending.

[Interview guide and baseline drill](understand.md) · Commit `58e754e`

### Repository setup

| Field | Record |
| --- | --- |
| Stage | Repository setup |
| Task | Inspected the workspace, checked GitHub CLI authentication, initialized a local repository, and added the project README, Codex instructions, ignore rules, and this log. |
| Codex capability | Shell inspection and Git commands, plus workspace file editing. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Created a separate project folder to preserve the workspace. Used a fictional project scope for the public prototype. |
| Verification | `git status` reported that the parent workspace was outside a Git repository. GitHub CLI reported that login was required. Checked the staged file list, whitespace, and representative ignore rules before committing. |
| Commit or artifact | README.md, AGENTS.md, .gitignore, and docs/evidence.md in the repository setup commit. |

Commit `3bbb39a`.

### Understand the outage workflow

| Field | Record |
| --- | --- |
| Stage | Workflow design — Understand |
| Task | Drafted a five-question interview guide, a fictional incident walkthrough, an assumptions table, and a scored baseline drill. |
| Codex capability | Repository inspection, Markdown editing, and Git verification. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Used service and ward as the unit of the drill. Kept items open while local recovery confirmation was pending. |
| Verification | Checked the drill key against the fictional timeline and reviewed the staged changes for whitespace errors. Interviews and drill execution are pending. |
| Commit or artifact | [Interview guide and baseline drill](understand.md) |


### Confirm the requested partial-recovery scenario

| Field | Record |
| --- | --- |
| Stage | Understand — acceptance clarification and verification |
| Task | Inspected source, migrations, Git history, tests, and all eight evidence stages. Added the requested Lab and Pharmacy scenario to the discovery notes and aligned the walkthrough. Strengthened the browser check to follow the pharmacy record and current update links from the exact chatbot question after lab verification. |
| Codex capability | Repository inspection, evidence reconciliation, Playwright and Vitest verification. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Retain the existing Supabase stack and migrations. The optional PGlite demo uses the same SQL behind local session tokens and polling. Understand is the earliest unfinished stage because interviews and the timed handoff baseline require participant input. |
| Verification | `npm run build` passed. `npm test` passed four tests with the Supabase-only case skipped. `DRILL_TEST_PORT=4191 PLAYWRIGHT_BROWSERS_PATH=/tmp/hospital-browsers npm run test:e2e` passed all five demo tests. After both repairs were marked ready, the lab passed its check and the pharmacy lift remained open in the second coordinator window. Its answer timestamp matched the open row, and both the pharmacy link and its latest repair event opened. |
| Commit or artifact | [Acceptance scenario](understand.md#acceptance-scenario-to-verify) · [Browser regression](../tests/recovery.spec.ts) |

- `DOCKER_HOST=unix:///tmp/hospital-continue-podman.sock npm run setup:local` started local Supabase. `DRILL_TEST_BACKEND=supabase npm test` passed all five workflow tests. `DRILL_TEST_BACKEND=supabase DRILL_TEST_PORT=4192 PLAYWRIGHT_BROWSERS_PATH=/tmp/hospital-browsers npm run test:e2e` passed four browser tests, including the updated dual-location acceptance case. The demo-only transport fault test was skipped on Supabase.

The functional check uses scripted fictional roles. Interview responses and participant timing remain pending. The publication checks are recorded under Ship and Automate.

## Plan

Prototype scope and acceptance criteria documented.

[Prototype plan and acceptance criteria](plan.md) · Commit `5f62fd6`

### Plan the one-month prototype

| Field | Record |
| --- | --- |
| Stage | Workflow design — Plan |
| Task | Reviewed the repository and interview guide and documented the stack, workflow, roles, demo isolation, local setup targets, tests, and milestones. |
| Codex capability | Repository inspection, official documentation lookup, Markdown editing, and Git verification. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Use Supabase as the server and model independent recovery by service-location pair. Use a deterministic assistant and isolate public visitors by drill membership. |
| Verification | Checked the plan against the baseline scenario, reviewed Supabase Realtime authorization documentation, and checked the staged diff. Implementation and drill execution are pending. |
| Commit or artifact | [One-month prototype plan](plan.md) |

## Build

Runnable local prototype implemented.

[Database migrations](../supabase/migrations/) · Commits `adf13d1`, `bd5173d`

### Build the first recovery flow

| Field | Record |
| --- | --- |
| Stage | Prototype build — single service-location recovery |
| Task | Built reporting, assignment, acknowledgment, repair readiness, ward verification, and pair history. |
| Codex capability | Application and migration editing, terminal checks, and Playwright browser automation. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Use the same PostgreSQL workflow and RLS in a Docker-free local PGlite demo. The Supabase client path uses Auth and private Realtime Broadcast. |
| Verification | Production build passed. Vitest exercised database roles, invalid transitions, stale revisions, failed checks and reopening. Playwright passed the report-to-recovery flow in separate coordinator, responder, and narrow-screen ward contexts. The coordinator saw the ward's passing check without a page refresh in local demo mode. |
| Commit or artifact | `Single-pair outage recovery end to end` |

### Extend recovery to multiple services and add the desk assistant

| Field | Record |
| --- | --- |
| Stage | Prototype build — multi-service incidents and demo |
| Task | Seeded one fictional incident affecting the lab network and pharmacy lift. Added incident grouping, service filters, scoped chat with source links, connection and submission states, and local setup instructions. |
| Codex capability | Application and migration editing, TypeScript build, Vitest, and Playwright browser automation. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Use a fresh authorized snapshot for chat and payload-free Supabase refresh signals. Keep a Docker-free local demo that polls and runs the same SQL and RLS. |
| Verification | `npm run build`, two Vitest tests, and four Playwright tests passed. In Chromium, lab verification left the pharmacy lift open, the pharmacy's failed check returned its pair to In progress, and reconnect recovered the lab update. Chat linked to timestamped events, a lab account saw no pharmacy owner, and an unrelated visitor could not open another drill's link. Dropping the report response left one recorded outage and an on-screen unconfirmed warning. Playwright ran against the local demo. The manual timed baseline has not been run. |
| Commit or artifact | `Extend incidents, chat, and demo verification` |

## Test

Automated workflow, browser, and local Supabase checks ran. The manual handoff baseline is pending.

[Workflow tests](../tests/workflow.test.ts) · [Browser tests](../tests/recovery.spec.ts) · Commits `693b19a`, `cc1177e`

### Verify Shift handoff

| Field | Record |
| --- | --- |
| Date | 2026-12-09 |
| Stage | Test |
| Task | Build and verify the coordinator’s Shift handoff queue. |
| Codex capability | Git worktree isolation, React and TypeScript implementation, Vitest, and Playwright Chromium browser automation. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Reuse the authorized drill snapshot and its service and history links. Put unassigned rows first. Use a local date-time cutoff, initialized to one hour before opening the view, to mark recent updates while keeping older unresolved rows visible. |
| Commit or artifact | `Add coordinator shift handoff` on `feature/shift-handoff` · [Browser regression](../tests/recovery.spec.ts) |

- Baseline at `a03939b` on Node.js 22.23.1. `npm ci --offline` and `npm run build` passed. `npm test` passed four cases with the opt-in Supabase case skipped. `PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium npx playwright install chromium` succeeded using the cached binaries in a writable directory. `PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4197 npm run test:e2e` passed all five baseline Chromium cases.
- With Shift handoff implemented, `npm run build` passed and `npm test` passed four cases with the opt-in Supabase case skipped.

- The first Chromium run passed all five existing cases. The new case failed on a row locator scoped to the queue twice. After correcting the locator, `PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4197 npm run test:e2e` passed all six cases in 24.0 seconds.
- The browser brought Lab network and Pharmacy lift to repair-ready and verified the network in the Lab session. The coordinator queue updated without a reload. Pharmacy lift stayed open, named Pharmacy staff for the next check, and retained the assigned responder. Its timestamp opened the responder’s repair-ready history entry, and its service link opened the record. An older unassigned Alder Ward phones outage stayed first in the queue with “No change since” while the lift showed “Changed since.” The queue fit a 320 CSS pixel viewport without horizontal overflow.
- Live Supabase verification and the separate timed human handoff baseline remain pending.

### Verify connection recovery and concurrent edits

| Field | Record |
| --- | --- |
| Date | 2026-12-09 |
| Stage | Test |
| Task | Reproduce connection and editing races, retain drafts, and verify recovery on the demo and local Supabase. |
| Codex capability | Source and SQL review, Vitest, Playwright network interception, and local Supabase verification through Podman. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Keep the existing row lock, expected revision check, role checks, and unique event revision as the duplicate-write protection. Keep each draft on the revision it started from and require review before submitting against a newer revision. |
| Commit or artifact | `Reconcile outage drafts after reconnect` · [Browser tests](../tests/recovery.spec.ts) · [Workflow tests](../tests/workflow.test.ts) |

- The baseline at `063de8b` already disabled submission while offline, kept the note in the open form, treated a dropped response as unconfirmed, and refreshed on reconnect. `npm test` passed four demo tests with the opt-in Supabase case skipped. Competing writes at one revision committed once. Duplicate verification left one passing event. A replay of the old check was rejected both immediately after reopening and after the responder made the record ready for another verification.
- The baseline reconnect browser run passed five cases and failed the new draft review assertion. Another browser reopened Lab network while the coordinator was offline. The returning coordinator got the authoritative “In progress” status, but their draft moved from the reopen form to the assignment form without an explanation or a review step.
- Snapshot reads already ran one at a time, and Realtime messages were refresh signals. A targeted run of the delayed-response test against an untouched copy of `063de8b` on port 4199 exposed a different race. Releasing a pre-write read after a write response was lost briefly returned the dashboard to “Connected” while the post-write read was still held. The client now discards a read that started before the submission settled.
- The new reconnect check verifies that the detail and dashboard show the disconnected state, the detail refresh time advances on reconnect, the reopening appears in the review, and the coordinator must choose **Use current record** before sending the saved draft. The demo transport test verifies the draft stays visible and the dropped response leaves the submission labeled unconfirmed while a fresh snapshot reconciles the accepted report.
- `npm run build` passed the TypeScript and Vite production build. `DOCKER_HOST=unix:///tmp/hospital-handoff-podman.sock npm run setup:local` succeeded. `DRILL_TEST_BACKEND=supabase npm test` passed all five workflow cases, including the live duplicate and replay checks.
- `PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4197 npm run test:e2e` passed all six Chromium cases in 28.0 seconds. `DRILL_TEST_BACKEND=supabase PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4198 npm run test:e2e` passed five cases in 16.5 seconds with the demo-endpoint transport injection skipped.

### Verify cited chatbot answers

| Field | Record |
| --- | --- |
| Date | 2026-12-09 |
| Stage | Test |
| Task | Extend the read-only chatbot with changed-since, local verification, unassigned work, next action, and evidence follow-up queries. |
| Codex capability | TypeScript and SQL implementation, Vitest boundary checks, and Chromium browser verification on the Docker-free demo and local Supabase. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Share the Shift handoff next-action rules and fetch the same authorized snapshot. Use the drill’s start date for a time without a date, interpret it in the browser’s timezone, and compare recorded events after the cutoff through the database read time. |
| Commit or artifact | `Add cited handoff answers to outage chat` · [Query tests](../tests/chat-answer.test.ts) · [Browser tests](../tests/recovery.spec.ts) |

- `npm run build` passed. `npm test` passed eight cases with the opt-in live case skipped. The focused tests exercised ambiguity, partial recovery, exact start and end boundaries, an event one microsecond after the cutoff, the drill date across midnight, and exclusion of unauthorized records and events.
- `PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4197 npm run test:e2e` passed all eight Docker-free Chromium cases in 31.6 seconds. Chromium clarified which lift, accepted “At Pharmacy,” listed unassigned records, and distinguished an empty answer, a disconnected stale answer, and an injected read failure. After Lab verified the network, the chat named Pharmacy staff for the remaining lift check and opened its repair-ready timeline event. The changed-since answer showed the timezone and interval, and its Alder Ward lift citation opened the matching record and focused the exact event.
- `DOCKER_HOST=unix:///tmp/hospital-handoff-podman.sock npx supabase migration up --local` applied the snapshot clock migration. `DRILL_TEST_BACKEND=supabase npm test` passed all nine cases. The snapshot function retained invoker permissions. `DRILL_TEST_BACKEND=supabase PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4198 npm run test:e2e` passed seven cases in 17.9 seconds. The Lab role could not cite the Pharmacy record. The demo-only dropped-submission injection was skipped.

### Evening shift handoff

| Field | Record |
| --- | --- |
| Date | 2026-12-14 |
| Stage | Test |
| Task | Add the isolated evening fixture, timed handoff submission, and comparable manual baseline. |
| Codex capability | PostgreSQL seeding, React form and scoring implementation, Vitest, and Chromium browser automation. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Use a fresh drill per visitor and score against the authorized snapshot at timer start. Reuse the handoff workflow to determine each expected next action. |
| Commit or artifact | `Add timed evening shift handoff drill` · [Browser cases](../tests/evening-handoff.spec.ts) · [Facilitator guide](understand.md#comparable-evening-handoff-baseline) |

#### Automated verification

- `npm ci --offline`, `npm run build`, and `npm test` passed on Node.js 22.23.1. The default workflow suite passed nine tests with one opt-in Supabase test skipped. The seed check confirmed four records with repeatable states, a four-hour-old unassigned outage, a local verification event, and cross-drill isolation.
- The first browser run exposed scoring that tried to trim a numeric draft row ID and two existing locators that also matched the new scenario button. Scoring now examines the four response fields, and those locators select the exact Shift handoff label.
- `PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4197 npm run test:e2e` passed all 11 Chromium cases in 43.3 seconds. The perfect handoff scored 0 missed, 0 extra, and 3 of 3 next actions. Omitting Pharmacy lift scored 1 missed, 0 extra, and 2 of 3 next actions. Adding verified Lab network scored 0 missed, 1 extra, and 3 of 3 next actions. The browser confirmed the key stayed hidden before submission, access from a separate visitor was denied, and the original seeded drill was still available.
- `DOCKER_HOST=unix:///tmp/hospital-handoff-podman.sock npx supabase migration up --local` applied the evening migration. `DRILL_TEST_BACKEND=supabase npm test` passed all 10 tests. `DRILL_TEST_BACKEND=supabase PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4198 npm run test:e2e` passed 10 Chromium tests in 33.5 seconds, including all three scoring cases. The demo-only dropped-submission test was skipped.

#### Participant results

- Manual baseline pending. App drill pending. No participant has completed either run in this evidence pack.

### Verify the live local Supabase stack

| Field | Record |
| --- | --- |
| Stage | Prototype verification — Supabase Auth and Realtime |
| Task | Started local Supabase through Podman, applied the migrations, generated ignored client configuration, and ran the browser suite against the Supabase backend. |
| Codex capability | Local container setup, browser automation, and WebSocket frame assertions. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Add a Supabase test mode that checks the configured backend and observes a private Realtime refresh frame. Keep the injected response-drop test in the local demo suite. |
| Verification | `npm run setup:local` succeeded. With `DRILL_TEST_BACKEND=supabase`, Playwright passed three interface cases and skipped the demo-only response-drop test. The tests observed broadcast frames, ward confirmation without reload, isolated drill access, chat source links, reconnection, and multi-service reporting. A separate persistent-demo check reopened its database and found both seeded pairs. |
| Commit or artifact | `Verify recovery with live Supabase Auth and Realtime` |

### Automate core workflow regressions

| Field | Record |
| --- | --- |
| Stage | Prototype verification — workflow regressions |
| Task | Added tests for competing writes, duplicate verification, restart persistence, and session isolation. Extended the browser drill to compare both coordinator screens and chat during partial recovery and after reconnect. |
| Codex capability | Vitest, Playwright, Supabase integration checks, and trace inspection. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Used the same authorized coordinator identity in both screens and a separate ward identity to verify the lab. The ward's location restriction remained in effect. |
| Verification | See commands and observations below. |
| Commit or artifact | `Test workflow races, persistence, and cross-browser recovery` |

- `npm test` — Four tests passed and the live Supabase test was skipped. The local SQL tests covered role checks, partial recovery, reopening, concurrent requests at the same revision, duplicate verification, and persistent data and isolation after reopening the database.
- `DOCKER_HOST=unix:///tmp/hospital-podman-qa.sock npm run setup:local` — Supabase started on the temporary Podman socket and reused the ignored client configuration.
- `DRILL_TEST_BACKEND=supabase npm test` — Five tests passed. In live Supabase, one competing repair update and one duplicate verification attempt committed per revision. Their competing requests received the stale-record rejection.
- `npm run build` — TypeScript and Vite build passed.
- `DRILL_TEST_PORT=4181 DRILL_TEST_BACKEND=supabase PLAYWRIGHT_BROWSERS_PATH=/tmp/hospital-browsers npm run test:e2e` — The browser drill timed out waiting for the pharmacy assignment. The trace showed the test began interacting before the new incident detail finished opening. Added explicit heading assertions before filling the selected service form.
- `DRILL_TEST_PORT=4182 DRILL_TEST_BACKEND=supabase PLAYWRIGHT_BROWSERS_PATH=/tmp/hospital-browsers npm run test:e2e -- --output /tmp/hospital-qa-supabase` — Three passed, with the demo-only dropped-response test skipped. Both coordinator screens and both chat answers showed the unresolved lift after the lab's passing check. The offline screen displayed stale data, then retrieved the reopened lab outage on reconnect. Chat matched the dashboard update and timestamp, and its source link opened that history entry.
- `DRILL_TEST_PORT=4183 PLAYWRIGHT_BROWSERS_PATH=/tmp/hospital-browsers npm run test:e2e -- --output /tmp/hospital-qa-demo` — The first attempt overlapped with the Supabase run and hit Vite's project lock. Reran the same command after the other server stopped. All four tests passed, including the dropped-response check.
- `DOCKER_HOST=unix:///tmp/hospital-podman-qa.sock npx supabase stop` — Stopped the local test stack with its data backed up.
- Manual verification — Inspected the Playwright trace to diagnose the initial failure. The workflow, reconnect, and chat checks were automated. The separate timed handoff baseline remains pending.

## Review

Code and mobile keyboard review completed. Physical-device and screen-reader checks are pending.

[Chat invalidation and source links](../src/chat.tsx) · [Mobile keyboard regression](../tests/recovery.spec.ts) · Commit `0cc7909`

### Review mobile reporting, keyboard verification, and live handoff

| Field | Record |
| --- | --- |
| Date | 2026-12-14 |
| Stage | Review |
| Task | Complete the report, repair verification, and live handoff flows in Chromium and fix reproduced issues. |
| Codex capability | Playwright keyboard and accessibility assertions, parallel browser sessions, screenshot inspection, viewport and forced-colors emulation. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Preserve focus on surviving controls and give focus a nearby destination when a live update removes the active control. Use concise polite announcements for connection and handoff changes. |
| Commit or artifact | `Preserve focus during live outage updates` · [Browser regressions](../tests/recovery.spec.ts) |

| Workflow or check | Before | After |
| --- | --- | --- |
| Report an outage at 320 CSS pixels | Report submitted with labeled controls and no page overflow. The native incident chooser truncated the long selected title. | The full title wraps beneath the chooser and is exposed as its accessible description. Reporting still completes and returns focus to the report toggle. [Before](evidence-images/mobile-report-before.png) · [After](evidence-images/mobile-report-after.png) |
| Verify a Lab repair by keyboard | Tab and Enter reached the record and submitted the local result. Focus fell out of the detail when the verification button disappeared. | Chromium confirmed the verification and focus returned to the detail. History says when the event was recorded, with its UTC offset. |
| Prepare a handoff during a second-browser update | The coordinator received the ward change. When the focused Lab row left the unresolved list, focus had no useful destination. The open detail also duplicated the connection live region. | On row removal, focus moves to the unresolved heading and one polite summary identifies the change. A live update to a record being edited retained the exact draft and textarea focus. The detail retains the connection text, and the banner announces changes. |
| Status and time cues | Badge text already identified states without color. Row and history timestamps lacked consistent context and an offset. | The forced-colors handoff capture retained status, ownership, and change labels. Recorded time, last successful refresh, and the cutoff timezone have distinct labels. |

Review methods were Chromium viewport emulation at 320 and 390 CSS pixels, screenshot inspection, forced-colors emulation, and targeted automated accessibility checks for accessible names and descriptions, focus, and live-region markup. Physical-device testing and human screen-reader testing remain pending.

`npm ci --offline` and `npm run build` passed. `npm test` passed nine tests with the opt-in case skipped, and `DRILL_TEST_BACKEND=supabase npm test` passed all ten. The first post-fix Supabase run exposed a test that could type into the previous record while the hash navigation completed. The regression now waits for the selected Lab record before entering the draft. `DRILL_TEST_BACKEND=supabase PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4198 npm run test:e2e` then passed ten Chromium cases in 17.9 seconds, with the demo-only dropped-submission test skipped. `PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4197 npm run test:e2e` passed all eleven demo Chromium cases in 31.4 seconds.

### Review recovery accuracy and mobile reporting

| Field | Record |
| --- | --- |
| Stage | Prototype verification — acceptance review |
| Task | Reviewed recovery and role transitions, drill isolation, refresh and submission behavior, chat, and mobile keyboard reporting. |
| Codex capability | Source review, TypeScript edits, database tests, and Chromium regression tests. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | A confirmed high-severity finding was that chat could keep asserting a passing ward check after the dashboard received a reopening. The answer now clears when authorized pair revisions or visibility change. The unresolved heading retains the unfiltered total and reports how many rows match. The report focuses its heading on open and returns focus to its trigger on completion or close. |
| Verification | In the demo browser suite, all five tests passed. The reconnect regression starts with a passing chat answer, reopens the outage from the other browser, confirms the old answer is withdrawn, and checks that a fresh answer links to the reopening. At 320 CSS pixels the keyboard-only report reached all inputs and submitted without horizontal overflow. |
| Commit or artifact | `Prevent stale recovery claims and improve report navigation` |

- `npm test` passed four local tests and skipped the Supabase-only test. `DRILL_TEST_BACKEND=supabase npm test` passed all five, including the competing write and duplicate verification requests.
- `DRILL_TEST_PORT=4184 PLAYWRIGHT_BROWSERS_PATH=/tmp/hospital-browsers npm run test:e2e` passed all five browser cases.
- `DRILL_TEST_PORT=4185 DRILL_TEST_BACKEND=supabase PLAYWRIGHT_BROWSERS_PATH=/tmp/hospital-browsers npm run test:e2e` passed four cases and skipped the demo-only injected transport fault. The isolation and reconnect checks passed on both backends.
- `npm ci --offline --cache /tmp/hospital-npm` and `npm run build` passed in a fresh temporary source tree with the review changes. The timed handoff baseline and a physical-device or screen-reader session were not run.

## Document

First-time reader documentation and clean-checkout verification.

[README and walkthrough](../README.md) · [Repository instructions](../AGENTS.md)

| Field | Record |
| --- | --- |
| Stage | Document |
| Task | Rewrote the first-time setup and 90-second walkthrough, checked repository instructions against the actual scripts, and grouped existing evidence under the eight challenge stages. |
| Codex capability | Repository inspection, Markdown editing, clean-checkout setup, and Playwright verification. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Lead with the Docker-free demo and keep the Supabase setup separate. The walkthrough begins with roles prepared and leaves the lift unresolved when the lab verifies. |
| Verification | See clean-checkout results below. |
| Commit or artifact | `Document the prototype and organize challenge evidence` |

- Cloned the repository locally without hardlinks, copied in the documentation changes, and used Node.js 22.23.1. `npm ci` succeeded using the existing offline npm cache. `npm run build` passed, and `npm test` passed four tests with the Supabase-only case skipped.
- `npm run demo -- --port 4187 --strictPort` started the app without existing environment or database files. `npx playwright install chromium` succeeded with the local browser cache. `DRILL_TEST_URL=http://127.0.0.1:4187 npm run test:e2e` passed four browser tests against that server and skipped the demo-endpoint fault injection reserved for the self-launched suite. The seeded lab recovery left the pharmacy lift unresolved.
- `DOCKER_HOST=unix:///tmp/hospital-docs-podman.sock npm run setup:local` started Supabase and created a fresh ignored `.env.local`.
- The self-launched `npm run test:e2e` suite passed all five cases. `DRILL_TEST_BACKEND=supabase npm test` passed all five tests, and `DRILL_TEST_BACKEND=supabase npm run test:e2e` passed four with the demo-only fault injection skipped.
- Checked every relative Markdown target, the eight stage headings, and the existence of the recorded commit IDs. The 90 seconds is a walkthrough time budget. A timed human dry run remains pending.

## Ship

The original `v0.1.0` tag and archive checks are preserved below. The public repository is [rohan-0018/hospital-outage-desk](https://github.com/rohan-0018/hospital-outage-desk). The release uses the Docker-free local demo. The [GitHub source release](https://github.com/rohan-0018/hospital-outage-desk/releases/tag/v0.1.1) uses the [quick start](../README.md#quick-start-and-demo-access). A hosted app remains pending.

| Field | Record |
| --- | --- |
| Stage | Ship |
| Task | Verified the release from a clean checkout, including the judge's seeded drill, second-window recovery, and the chatbot. Prepared an annotated tag and source archive. |
| Codex capability | Git and GitHub CLI inspection, Sites target discovery, clean builds, Vitest, Chromium browser automation, and credential-pattern checks. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Package tracked source for the Docker-free launch path, with the lockfile and migrations. Keep local runtime data and environment configuration outside the archive. |
| Verification | See commands and observed results below. |
| Commit or artifact | Local tag `v0.1.0`, archive `hospital-outage-desk-v0.1.0.tar.gz`, [launch instructions](../README.md#quick-start-and-demo-access). |

- `npm ci` with the existing offline npm cache succeeded in a clean clone of `ebb0a88`. `npm run build` passed before creating any local environment file. `npm test` passed four workflow tests and skipped the live-Supabase-only check.
- `DRILL_TEST_PORT=4188 PLAYWRIGHT_BROWSERS_PATH=/tmp/hospital-browsers npm run test:e2e` passed all five browser cases at `http://127.0.0.1:4188/`. A separate session could not open another drill. The Lab browser confirmed recovery, and the authorized dashboard and chatbot still showed the pharmacy lift as unresolved, with a link to its timestamped record.
- `DOCKER_HOST=unix:///tmp/hospital-ship-podman.sock npm run setup:local` succeeded. `DRILL_TEST_BACKEND=supabase npm test` passed all five workflow tests. `DRILL_TEST_BACKEND=supabase DRILL_TEST_PORT=4189 PLAYWRIGHT_BROWSERS_PATH=/tmp/hospital-browsers npm run test:e2e` passed four browser cases at `http://127.0.0.1:4189/` and skipped the local-demo-only response-drop injection.
- Scanned tracked source history and the production bundle for common credential patterns. The scan found no matches. The source archive is generated from the tag with `git archive`.


- Extracted the tagged archive into a fresh directory, installed from the lockfile, and ran `npm run demo -- --port 4190 --strictPort`. The local URL `http://127.0.0.1:4190/` returned HTTP success. `DRILL_TEST_URL=http://127.0.0.1:4190 PLAYWRIGHT_BROWSERS_PATH=/tmp/hospital-browsers npm run test:e2e -- --grep 'two browsers'` passed from the extracted source. The browser test checked drill isolation, two-window recovery, reconnection, and the unresolved lift in chat.
- Scanned all 26 archive files. The archive excludes local environment files, Git metadata, installed dependencies, and generated drill data. The source archive SHA-256 is `04c8dbd8dfaa0c59bfa3ea4c493a8c53c33584744a71467fd3935a628810298d`.

### Verify the public release

| Field | Record |
| --- | --- |
| Stage | Ship |
| Task | Published `v0.1.1` with the Docker-free launch instructions and exercised the judge path from a fresh clone of the public tag. |
| Codex capability | Git, GitHub CLI, local demo launch, and Playwright browser automation. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Kept the original `v0.1.0` tag and used a new annotated tag for the public release. |
| Verification | The clean checkout resolved to `bde6c48`. On Node.js 22.23.1, `npm ci` succeeded and `npm run demo -- --port 4198 --strictPort` served the app. The Chromium suite against that server passed four tests and skipped the dropped-response injection reserved for the self-launched suite. **Start seeded drill** opened both seeded outages as coordinator. After Lab staff verified the network, the pharmacy lift remained unresolved and chat opened its record and latest repair update. |
| Commit or artifact | [GitHub release v0.1.1](https://github.com/rohan-0018/hospital-outage-desk/releases/tag/v0.1.1) · [Browser test](../tests/recovery.spec.ts) |

### Public history audit

On 2026-12-04, Codex used Git, GitHub CLI, and source inspection to audit the 13 existing commits and publish the original history through `77340cd`. Model and reasoning effort were not recorded. GitHub authenticated as the repository owner. Review of the seed SQL, scripts, tests, and discovery notes found fictional operational data. A scan of all 67 unique tracked blobs found no common credential patterns. Tracked environment settings are placeholders. Local environment configuration, dependencies, generated data, and test output are ignored. Original Git author metadata is preserved.

## Automate

[Build and test workflow](../.github/workflows/ci.yml) is configured for push and pull request events. The [first hosted push run](https://github.com/rohan-0018/hospital-outage-desk/actions/runs/47352062736) passed on `77340cd`, including the production build, workflow tests, Chromium installation, and browser suite. The [release-tag run](https://github.com/rohan-0018/hospital-outage-desk/actions/runs/47352457154) also passed all workflow steps on `v0.1.1` (`bde6c48`).

| Field | Record |
| --- | --- |
| Stage | Automate |
| Task | Added production build, Vitest, and Chromium browser checks to GitHub Actions. Audited the evidence and verified the existing source release against the current runtime and launch instructions. |
| Codex capability | Workflow editing, YAML validation, clean-checkout testing, Git integrity checks, and archive comparison. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Run the full demo browser suite in CI, including the two-window partial-recovery regression. Use ephemeral local demo storage so pull request jobs require no Supabase credentials. Keep the manually selectable live Supabase suite. |
| Verification | Checked the workflow events, permissions, commands, and partial-recovery test. Compared the runnable application and setup files with `v0.1.0` and regenerated its source archive byte for byte. See local CI-equivalent results below. |
| Commit or artifact | `Add build and test CI and audit challenge evidence` · [Partial-recovery regression](../tests/recovery.spec.ts) |

### Submission audit

| Requirement | Evidence and status |
| --- | --- |
| Public GitHub repository | The original commit history and `v0.1.0` tag are public. [GitHub repository](https://github.com/rohan-0018/hospital-outage-desk) |
| Authentic commit history | The local history contains the recorded setup, planning, implementation, test, review, documentation, and release commits. `git fsck --strict --no-dangling` passed. |
| Repository instructions | [AGENTS.md](../AGENTS.md) describes actual build, demo, test, and evidence conventions. |
| Tests | [Vitest workflow tests](../tests/workflow.test.ts) and [Playwright browser tests](../tests/recovery.spec.ts) are in the repository. Local Supabase test results are recorded in Test and Ship. Hosted CI passed on `77340cd`. |
| Understand | Discovery guide and scoring key exist. Participant interviews, timed manual baseline, and timed prototype comparison are pending. |
| Plan | The scope and acceptance criteria exist. The release demonstrates the later Lab and Pharmacy acceptance scenario. The original Alder, Birch, and Cedar handoff checkpoint remains a manual exercise. The later Lab and Pharmacy seed uses two service-location pairs, and the browser suite exercises the passing and failed checks with separate location identities. |
| Build | The runnable source, migrations, fixture, and role-based UI are in Git. |
| Test | Automated workflow and browser evidence is recorded above. Human drill measurements are pending. |
| Review | Source and Chromium keyboard checks are recorded. Physical-device and screen-reader checks are pending. |
| Document | The README includes launch instructions and a scripted walkthrough. Human walkthrough timing is pending. |
| Ship | The repository is public and the release uses the local Docker-free demo. A hosted app remains pending. |
| Automate | The hosted build and test workflow passed on the initial public push. |
| Actual settings | Model and reasoning effort were unavailable in the recorded sessions and are marked “not recorded.” |
| Runnable release | Public `v0.1.1` was verified from a clean checkout. The original `v0.1.0` archive verification is preserved in Ship. |

### Local CI-equivalent run

- In a clean checkout, `CI=true npm ci` succeeded using the local npm cache and `CI=true npm run build` passed.
- `CI=true npm test` passed four tests and skipped the opt-in live Supabase test.
- With Chromium already available on this machine, `CI=true npx playwright install chromium` and `CI=true npm run test:e2e` completed. All five browser cases passed, including the lab passing its check while the pharmacy lift stayed unresolved and the second browser caught up after reconnect.
- The hosted push run above also passed the runner’s Ubuntu dependency installation.

## v0.2.0 release audit

| Field | Record |
| --- | --- |
| Date | 2026-12-14 |
| Task | Audit the Shift handoff branch and prepare the next minor source release. |
| Codex capability | Git and SQL review, GitHub CLI, Vitest, Playwright Chromium, and local Supabase. |
| Actual model | not recorded |
| Actual reasoning effort | not recorded |
| Decision | Preserve v0.1.1 and use a new minor tag for the handoff dashboard, cited answers, and evening drill. |

| Challenge stage | Evidence and status |
| --- | --- |
| Understand | [Interview guide and fictional packet](understand.md) document the workflow assumptions and manual comparison. Interviews and participant outcomes are pending. |
| Plan | [Prototype plan](plan.md) defines independent recovery, location-scoped permission, reconnection, and handoff measurement. The [evening facilitator guide](understand.md#comparable-evening-handoff-baseline) defines the later three-row scoring key. |
| Build | [Handoff](../src/handoff.tsx), [chat answers](../src/chat-answer.ts), and [evening fixture](../supabase/migrations/202612040006_evening_handoff.sql) implement the workflow through the existing authorized snapshot. |
| Test | [Unit and boundary checks](../tests/chat-answer.test.ts), [database checks](../tests/workflow.test.ts), [browser recovery](../tests/recovery.spec.ts), and [evening scoring](../tests/evening-handoff.spec.ts) cover the changes. |
| Review | The accessibility evidence above records the reproduced issues, captures, and targeted checks. Physical-device and human screen-reader sessions remain pending. |
| Document | The [90-second walkthrough](../README.md#90-second-walkthrough) puts preparation before the timed sequence. The 90 seconds are a presentation budget. Human timing remains pending. |
| Ship | [v0.1.1](https://github.com/rohan-0018/hospital-outage-desk/releases/tag/v0.1.1) was confirmed public and still points to `bde6c48`. The [v0.2.0 release page](https://github.com/rohan-0018/hospital-outage-desk/releases/tag/v0.2.0) is the record for the new tag and clean-checkout verification. |
| Automate | [GitHub Actions](https://github.com/rohan-0018/hospital-outage-desk/actions) runs the build, unit and workflow tests, and Chromium against the Docker-free backend. Live Supabase coverage is recorded separately. |

The branch review covered the SQL migrations, demo dispatch, client reads and writes, fixtures, test data, screenshots, and evidence links. The snapshot remains security-invoker and checks membership through the existing policies. The evening seed accepts no drill identifier and creates its own drill before adding records. Role and revision rules for staff writes remain in the shared SQL functions. The branch has no tracked local configuration or database files. The fixture names, notes, and captured report are fictional. A scan of added lines across feature commits found no common credential patterns.

Participant interviews, actual manual and app handoff results, physical-device testing, human screen-reader testing, and human walkthrough timing remain pending. This release provides a local source demo.

| Backend | Checks in the release audit |
| --- | --- |
| Docker-free demo | `npm ci --offline` and `npm run build` passed. The build also passed with Supabase configuration blanked. `npm test` passed nine cases and skipped the live-only case. `PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4197 npm run test:e2e` passed all 11 Chromium cases in 42.7 seconds, including the injected lost response. |
| Local Supabase | `npm run setup:local` passed through the Podman socket. `DRILL_TEST_BACKEND=supabase npm test` passed all 10 cases. `DRILL_TEST_BACKEND=supabase PLAYWRIGHT_BROWSERS_PATH=/tmp/handoff-chromium DRILL_TEST_PORT=4198 npm run test:e2e` passed 10 Chromium cases in 28.8 seconds and skipped the demo-only endpoint fault. The run exercised Realtime, local verification, source links, and evening scoring. |

All relative file links in the README, evidence pack, plan, and facilitator guide resolved. Earlier local command results without retained raw logs remain labeled as reported results. The release page carries the public PR and CI references.
