# Understand the outage workflow

## Ten-minute interview

Ask the same five questions of a ward staff member, a coordinator, or a responder. Spend one minute setting context, two minutes each on questions 1–4, and one minute on question 5. Ask for a recent outage or drill and capture only anonymized notes. Use role labels and omit patient details, staff names, and identifying incident details.

Role: __________\
Outage or drill: __________

1. **During the last outage or drill, how did each affected ward confirm its own services had recovered?** Probe for who tested what locally and where they recorded the result.\
   Anonymized answer: ________________________________________
2. How did ward staff first report the outage, and what details did they give about the service and location?\
   Anonymized answer: ________________________________________
3. How did the coordinator and responder know who owned each affected service at each location?\
   Anonymized answer: ________________________________________
4. Where did responders post their latest updates, and how did the coordinator find them at handoff?\
   Anonymized answer: ________________________________________
5. What happened when a responder reported restoration but a ward still could not use the service or had yet to check it?\
   Anonymized answer: ________________________________________

## Fictional incident walkthrough

The following messages are fictional drill inputs for Briar Lantern Hospital. Times are on the same simulated shift.

| Time | Role | Message |
| --- | --- | --- |
| 09:00 | Ward staff | Alder Ward and Birch Ward report that their scheduling terminals cannot open the schedule. Cedar Ward reports that its inventory label printer cannot print a test label. |
| 09:02 | Coordinator | Assigns Responder A to scheduling in both wards and Responder B to inventory label printing in Cedar Ward. Both responders accept. |
| 09:08 | Responder A | Reports that scheduling is available centrally and asks both wards to open the schedule on a local terminal. |
| 09:10 | Alder Ward staff | Opens the schedule locally and reports success to the coordinator. |
| 09:11 | Birch Ward staff | Reports that the schedule still will not open on the ward terminal. |
| 09:12 | Responder B | Reports that the printer is reachable and asks Cedar Ward to print a test label. The ward has yet to report a result. |

In this scenario, the coordinator marks scheduling recovered in Alder Ward and keeps Birch Ward scheduling and Cedar Ward label printing open at handoff. Responder A still owns the Birch Ward item, and Responder B still owns the Cedar Ward item.

## Assumptions to validate

Every entry below is a working assumption for the prototype.

| Assumption | What to validate in interviews |
| --- | --- |
| Ward staff can identify the affected service and location in their first report. | Which details are usually known at report time and which arrive later? |
| The coordinator assigns an owner for each service and location, and the responder acknowledges ownership. | How do assignments, acknowledgments, and reassignments actually reach the desk? |
| Each ward provides a local check before the coordinator closes its item. | Who can perform the check, what counts as success, and how are exceptions handled? |
| The coordinator can retrieve the latest meaningful update for each open item at handoff. | Which sources carry updates, and how does the desk reconcile conflicting reports? |

## Baseline drill

Have a facilitator give the coordinator only the fictional message table, using the current or simulated manual workflow before introducing the prototype. Start timing when the messages are available. Give the coordinator up to five minutes to submit a handoff list as of 09:12, with one row per unresolved service and location. Each row must include service, location, owner, and latest update with its time. Keep the walkthrough conclusion and answer key with the facilitator until scoring.

### Facilitator answer key

| Service | Location | Owner | Latest update |
| --- | --- | --- | --- |
| Scheduling | Birch Ward | Responder A | 09:11 — Ward still cannot open the schedule locally. |
| Inventory label printing | Cedar Ward | Responder B | 09:12 — Printer reachable. Local test label requested and result pending. |

Match rows by service and location. Count complete correct rows out of two, missing rows, extra rows (including duplicates), and incorrect or missing fields on matched rows. Equivalent wording is acceptable if it preserves the timestamp and meaning. Record elapsed time or a timeout at five minutes. A complete handoff has two correct rows and zero missing or extra rows.

Drill status: pending\
Date and workflow used: __________\
Correct rows / 2: __________\
Missing rows: __________\
Extra rows: __________\
Incorrect or missing fields: __________\
Elapsed time or timeout: __________


## Acceptance scenario to verify

Use the fictional **Morning service interruption** drill. Assign both the Lab network and Pharmacy lift to one responder, and have the responder mark both repairs ready. Sign in as Lab staff in a separate browser session and confirm the lab network only. The coordinator should still see the pharmacy lift open and awaiting ward verification. Ask **What is still down?** and check that the answer opens the pharmacy lift and its latest repair update.

This is the requested functional acceptance scenario. The interview observations and timed facilitation drill remain pending. See the [browser regression](../tests/recovery.spec.ts) for the automated check and the [evidence log](evidence.md) for its results.
