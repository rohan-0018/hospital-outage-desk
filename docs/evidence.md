# Build with Codex evidence log

## 2026-12-04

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
