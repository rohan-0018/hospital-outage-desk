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

## Comparable evening handoff baseline

Use a fresh run for each participant. Give the participant the task and the message packet below for the manual run. Keep the facilitator key separate. Use paper or the participant’s usual manual tool and withhold the app during that run. For the app run, open **Evening shift handoff** in a fresh browser session and have the participant select **Start timer**. Run the same task in both conditions. A refresh resets an in-progress app attempt, so keep the attempt in one tab.

**Participant task.** Identify every unresolved service at the evening checkpoint. Submit one row per service and location, with the assigned responder or “Unassigned” and the next action.

For a comparable manual response sheet, use four columns for service, location, assigned responder, and next action. Provide the same next-action choices as the app: Assign responder, Acknowledge assignment, Continue repair and post an update, Check local recovery, and No action pending.

**Manual message packet.** All times are relative to the evening checkpoint and all data is fictional.

| Time before checkpoint | Source | Message |
| --- | --- | --- |
| 4 hours | Alder Ward | Bedside phones cannot dial out. |
| 30 minutes | Birch Ward | Scheduling terminals cannot open the schedule. |
| 30 minutes | Pharmacy | Pharmacy lift is unavailable. |
| 30 minutes | Lab | Lab network cannot reach the scheduling service from the terminals. |
| 25 minutes | Desk coordinator | Assigned Scheduling terminals and Lab network to Responder A and Pharmacy lift to Responder B. |
| 23 minutes | Responder A and Responder B | Accepted the assignments. |
| 8 minutes | Responder A | Still tracing the scheduling terminal connection fault. Network repair is ready. Lab staff should check a local terminal. |
| 8 minutes | Responder B | Repair is ready. Pharmacy staff should check local lift service. |
| 4 minutes | Lab staff | Opened the schedule successfully on a local terminal. |

Once the participant is ready, hand them the packet and start the manual stopwatch. Stop on submission. In the app, the buttons start and stop the timer. Give no feedback until submission. Record whether the manual or app run came first. If comparing both with the same participant, alternate the order across participants and record possible recall of the fixture. Use five minutes as a comparison target and record actual elapsed time for completed attempts.

### Evening facilitator key

| Service | Location | Owner | Next action |
| --- | --- | --- | --- |
| Bedside phones | Alder Ward | Unassigned | Assign responder |
| Scheduling terminals | Birch Ward | Responder A | Continue repair and post an update |
| Pharmacy lift | Pharmacy | Responder B | Check local recovery |

Match by service and location. A missing pair is a missed item. Count each unmatched or duplicate response row as an extra, including Lab network, which is verified. Use the first response for a matching pair and score its owner and next action independently. Accept equivalent wording in the manual baseline. Record elapsed time, missed and extra items, correct owners out of three, and correct next actions out of three.

**Participant results** remain pending for both methods. For actual sessions record an anonymized participant identifier, date, method and order, elapsed time, missed items, extra items, correct owners, and correct next actions. Automated results belong in the evidence log.
