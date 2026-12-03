# One-month prototype plan

Build a responsive outage desk for Briar Lantern Hospital, a fictional hospital. Use the [interview guide and baseline drill](understand.md) as design inputs. The guide contains blank answer fields. The role boundaries and local recovery rules below are prototype decisions to validate in interviews.

## Stack and deliverables

- Use React, TypeScript, and Vite for the web client. Use Supabase as the server for PostgreSQL, Auth, the Data API, transactional database functions, and Realtime. Run the same stack locally with the Supabase CLI and Docker.
- Put schema, constraints, functions, grants, RLS policies, and Realtime configuration supported by SQL in versioned `supabase/migrations/`. Keep fictional seed data in `supabase/seed.sql` and use the same scenario templates when creating hosted drills. Include the Alder, Birch, and Cedar records at the baseline handoff checkpoint. Use a separate recovery scenario with two affected services in one ward and a third pair for one of those services in another ward so a single ward identity can demonstrate both pass and fail.
- In the build stage, add a root `.env.example` with placeholders for `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Browser configuration contains only public client configuration. Keep privileged credentials out of browser variables and Git.
- Document Node and Docker prerequisites and the planned judge path in README. The target is `npm ci`, `npm run setup:local` to start Supabase, initialize a fresh local database and fill ignored client configuration, then `npm run dev`. Rerunning setup should preserve existing drill data. Provide a separate explicit local reset command and document the Vitest and Playwright commands, including browser installation.

## Data model

| Record | Purpose and key fields |
| --- | --- |
| Drill | ID, creator Auth ID, created time, expiry. Each drill contains an isolated copy of the fictional hospital scenario. |
| Drill membership | Drill ID, Auth user ID, fictional display name, staff role, and permitted locations for ward staff. Each Auth identity has one role per drill. |
| Drill invite | Drill ID, fixed role and location scope, token hash, expiry and redemption state. Accessible only to controlled database functions. |
| Location and service | Stable drill-scoped location and service IDs and display names. Service categories are Power, Water, Medical gases, Suction, Lifts, HVAC, IT/network, Phones, Equipment, and Other. Use a named service for Other and the same workflow for all categories. |
| Incident | Drill ID, incident ID, title, reporter, and creation timestamp. Derive incident status from its authorized pairs. The coordinator's view is resolved only when every pair is verified. |
| Service-location pair | Drill ID, incident ID, service ID, location ID, current owner membership, status, and revision. Unique by incident, service, and location. Owner is empty before assignment. |
| Pair event | Drill ID, pair ID, revision, event type, database timestamp, actor membership, and relevant note, prior and next state, or verification result. Ward checks record the local test and pass or fail. The latest event supplies the handoff update. |

Use drill-scoped foreign keys so a pair, owner, or event cannot reference records from another drill. Keep events append-only during the drill. Every successful action writes the pair and its event in one transaction. Check the expected revision under a row lock so competing or stale actions fail without overwriting a newer ward result. Refresh the affected record before offering a retry.

## Workflow and permissions

| From | Action and authorized role | To |
| --- | --- | --- |
| No pair | Ward staff report for their assigned location or coordinator reports for any location in the drill. A coordinator can group several pairs into one incident and add pairs to an existing incident. | Reported |
| Reported | Coordinator assigns a responder in this drill. | Assigned |
| Assigned | Assigned responder acknowledges ownership. | In progress |
| In progress | Assigned responder posts a repair progress update. | In progress |
| In progress | Assigned responder reports restoration and requests a local check. | Awaiting ward verification |
| Awaiting ward verification | Ward staff at the affected location record a passing local check. | Verified |
| Awaiting ward verification | Ward staff at the affected location record a failed check and a reason. Retain the owner. | In progress |
| Verified | Ward staff at the affected location or coordinator reopen with a reason. Retain the owner and the previous verification history. | In progress |
| Assigned, In progress, or Awaiting ward verification | Coordinator reassigns to a different eligible responder and records a reason. The new owner must acknowledge before requesting a new check. | Assigned |

Coordinators can read all drill records relevant to handoff and ownership. Ward staff can read pairs and history for their permitted locations. Responders can read pairs and history currently assigned to them. Ward staff and responders can read parent incident summaries only when they can see a child pair, and any displayed counts apply to those visible pairs. Each role can see the minimum staff display information needed to identify an owner or event actor on a visible pair. A verified item is read-only until reopened. The coordinator cannot submit a ward verification.

Enable RLS for all exposed data. Base read policies on the authenticated identity, active drill membership, and the role's pair scope. Give browsers no direct table write grants. Expose one transactional operation per workflow action. For any privileged database function, use an explicit execution grant and fixed search path, derive the actor from `auth.uid()`, and check drill membership, role, target location or ownership, and current state before changing anything. Keep membership assignment and invite redemption server-controlled.

## Screens

| Screen | What the user can do |
| --- | --- |
| Start or join a drill | Start a fresh fictional scenario or accept a role-specific invitation from another browser. Show the active role and drill. |
| Dashboard and handoff | See open pairs with service, location, owner or unassigned state, status, and latest update with time. Filter by location, category, owner, or status. Show verified pairs separately. |
| Report outage | Enter the affected service, location, and observed impact. Let coordinators add multiple pairs to an incident. |
| Incident and pair detail | See authorized pairs, timestamped events, and permitted actions. Show separate restoration and local verification events. Provide durable incident, pair, and event links. |
| Read-only chatbot | Ask which pairs are unresolved, who owns a pair, or whether a ward confirmed recovery. Open the records supporting each answer. |

On narrow screens, show each handoff row as a card with the same fields and keep the detail actions keyboard accessible.

## Live updates and chatbot

Use Supabase private Realtime Broadcast with one topic per drill and receive permissions on `realtime.messages` tied to active drill membership. Committed database changes send a payload-free refresh signal. Clients cannot publish drill updates. Subscribe before fetching the initial snapshot, then reload authorized dashboard and open detail queries on signals and after reconnect. Clear cached data on drill or identity changes and show a reconnecting state while the view may be stale. [Supabase database subscriptions](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes) · [Supabase Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)

Use a deterministic TypeScript question parser and templates with suggested questions. Resolve service and ward names against the same RLS-filtered queries the dashboard uses, with a fresh read for each answer. Ask for clarification on ambiguous names and give supported examples for unsupported questions. Each factual answer links to its underlying pair and, for verification or latest updates, to the relevant event. Links reopen under the caller's normal permissions. Report a pending ward check separately from confirmed recovery and distinguish an empty visible result from a global claim. The assistant has no mutation path and needs no AI service or key.

## Public demo isolation

Starting a drill signs the visitor in with a Supabase Auth demo identity, creates a new drill with a fresh seed copy, and grants that identity coordinator membership for that drill only. The coordinator can generate a short-lived, single-use invitation for a responder or ward role in the same drill. Redeem it in a separate browser context with its own Auth identity, binding membership and consuming the invitation in one transaction. Keep the invite token out of persistent URLs after redemption and store only its hash. Direct incident or pair links grant no membership. A second visitor who starts their own drill receives distinct rows and a distinct Realtime topic.

Limit active drills per creator identity. Give each drill a 24-hour lifetime, deny database access after expiry, and schedule server-side cleanup. Realtime channel authorization can be cached across a connection, so broadcasts contain no record data and expired drills emit no further signals. [Supabase Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)

## Acceptance criteria

- **Workflow and integrity.** Vitest exercises the transition matrix against local Supabase using role sessions. Cover rejected transitions, cross-drill references, stale revisions, retained history after reassignment and reopening, and every service category through the shared reporting path.
- **Independent recovery.** In a seeded incident affecting multiple locations, a passing check for one ward leaves the other pairs open. A failed check returns only its pair to In progress. Restoring a service centrally leaves the pair unresolved until the affected ward passes its check.
- **Permissions and isolation.** Tests attempt direct reads and writes with the public browser configuration and role tokens. A ward cannot verify another ward's pair, a responder cannot update someone else's pair, and a coordinator cannot pass a ward check. Another drill cannot query records, follow record links, receive drill signals, or reuse an invitation from the first drill after redemption.
- **Two-browser recovery drill.** Playwright uses two isolated browser contexts. Start with coordinator and responder to observe repair and the pending check without manual refresh. In the second context, switch to a separate ward identity via an invitation and record one passing check and one failed check at its ward. Assert that the coordinator's dashboard and history update without refresh, unrelated pairs remain open, and a reconnect retrieves any changes missed while offline.
- **Handoff measurement.** Repeat the baseline task at the same fictional checkpoint. Score the same two expected rows, missing and extra rows, incorrect or missing fields, and elapsed time. The target is two correct rows with no omissions or extras within five minutes. Record baseline and prototype observations only after running both.
- **Assistant and setup.** Verify supported answers cite accessible records, reflect the latest state, and cannot read across drills or change a record. From a clean checkout, verify local setup, seed loading, and the drill without a paid AI key.

## Four-week build sequence

| Week | Milestone |
| --- | --- |
| 1 | Starting in Prompt 4, scaffold the client and local Supabase stack. Add migrations, seed data, Auth memberships, policy tests, and the setup guide. |
| 2 | Implement reporting, ownership, repair, local verification, reopening, and history. Complete the responsive dashboard and role actions. |
| 3 | Connect Realtime, implement the read-only assistant and record links, and add hosted drill provisioning and role invitations. |
| 4 | Run the manual baseline and prototype drill, exercise isolation and reconnection in Playwright, fix failures, and prepare the judge walkthrough. |
