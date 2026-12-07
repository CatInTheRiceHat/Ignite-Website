# Ignite Referral Rewards — QA Checklist

Last updated: 2026-11-28 (PST). All timestamps below are UTC.

Scope: QA Zite workspace `eb4ddd3d9baa9c19` only. Nothing in the production workspace, the original Fillout forms, or any production data was read or changed.

## How to read this

- **Passed / Failed** — backed by a test run, a log entry or a database record named in the Evidence column.
- **Not tested** — no result yet. Where the code makes the outcome predictable, the Evidence column says so, but that is a code reading, not a test.
- **Blocked** — cannot be tested until something outside the available tools happens (named in the column).
- "Fillout Results" could not be opened with the tools used here. Nothing in this file is a statement about what Fillout holds.

## Environment state

| Item | State | How it was checked |
|---|---|---|
| QA workspace, two apps, three tables | Present; table IDs match the handoff (`toWuKFLApna`, `tg1dcYD5XDR`, `tx9smzFqNMX`) | `get_workspace` |
| QA data | 1 family (code `QABT0GCQKCUF`), 1 session, 1 referral (`Approved` / `Manually verified` since 07:55:41 on 2026-11-29) | SQL on the three tables |
| QA portal `1dxqjsbi5k` | Published at commit `2b3d6e2` (snapshot 6487997): session-recording fix plus the website theme (styles only). Landing and invalid-link pages screenshotted from the live URL; the signed-in dashboard was not viewed | `publish_app`, browser screenshot |
| All three QA pieces | Republished at commit `ac22773` on 2026-11-29: portal (snapshot 6488343, invite page now opens on the form under "Referred by {name}"; header confirmed by screenshot of the live page), admin (snapshot 6488345, shows student, guardian email and flag reasons; not viewed), verifier (snapshot 6488340, suspicious-submission flags) | `publish_app`, browser screenshot |
| QA portal invite page | Republished at commit `3cf9b11` (snapshot 6488572): form fills the screen under the header; header has the website's logo, "Referred by {name}" and the website link. Checked on the live page at 1280×800 and 390×780 by screenshot: no page scroll, form area starts directly under the header. On the narrow screen Zite's "Made with Zite" badge overlaps the form's Start button | `publish_app`, browser screenshot |
| QA verifier automation `glbxidshea` | Now at commit `586e749` (snapshot 6488474). Webhook trigger, same URL as before. Its URL is a secret and is deliberately not written here | `publish_app` |
| QA admin `i4pqqjgktu` | Published snapshot 6467224, no unpublished changes; internal access mode | `get_logs`, `zite.config.json` |
| Admin review function | `reviewTestReferral` first ran on 2026-11-29 at 07:55 (verify, then approve), both successful | `get_logs` |
| Integrations | No third-party connections. One webhook automation (the verifier above); the duplicate form does not send to it yet | `create_sandbox` result, file listing |
| Handoff revision `6d6555c` | Was the repo head before this session's fix | `git log` in the sandbox |
| Rewards (2026-11-29) | New table `QA Reward Claims` (`tpJZEvrr3z3`), empty. Portal (snapshot 6490945) and admin (snapshot 6490948) published at commit `cb125a9` with the prize path, claims and payout batches. Neither screen was viewed after publishing | `create_table`, `publish_app`, SQL count |

## Test runs this session

- **Run A (before fix)** — called the portal's public backend functions directly with fabricated input against the QA database, then deleted the 12 rows it created.
- **Run B (after fix)** — same calls against the fixed code, plus 5 simultaneous events for each of 3 sessions and a replay of the original session; test rows deleted afterwards. Ran against the sandbox source of commit `f9dafba` before it was published; not repeated against the live deployment.
- **Run C (verifier, 2026-11-29)** — called the verifier automation's code directly with made-up webhook payloads (cases W1–W11) against the QA database, using fictional student details; test rows deleted afterwards and the original submission confirmed unchanged. The payloads follow the layout Fillout's webhook is expected to send; no real Fillout delivery has happened yet, so every "Passed (simulated)" below still needs one real submission to confirm.

## Phase 1 — Basic functionality

| # | Test | Status | Evidence |
|---|---|---|---|
| 1.1 | New family registration | Passed | Live run `1414147e` (02:11:04) created family row `d8c2e356`. One account only; two simultaneous first loads not tested. |
| 1.2 | Unique referral code generation | Passed | Code `QABT0GCQKCUF` matches the expected format. Collision handling is untested (only one family exists). |
| 1.3 | Correct referral-link generation | Passed | Live `checkTestCode` and `recordTestSession` runs at 03:50 carried the family's code, so the link delivered it. The dashboard UI itself was not viewed. |
| 1.4 | Link opens in an incognito window | Not tested | Logs cannot show whether the 03:50 visit was a private window. |
| 1.5 | Embedded duplicate form loads | Passed | Live run `274d3ed1` (03:50:06) recorded the embed's "opened" event with a session ID. |
| 1.6 | Submitting fictional student information | Blocked | Needs Fillout Results for form `4cBsen9WVaus`; the portal stores no student fields. |
| 1.7 | Correct Fillout session ID captured | Passed | Portal captured `271a27b5-9b4d-40c1-9b6e-f59419dfd062` on open and on submit (run `3205fcfb`). The installed embed (`@fillout/react` 3.1.2) names this value `submissionUuid`. Elaine reported on 2026-11-28 that she found it in the duplicate form's Results after first missing it. Reported by Elaine; not seen through tools. |
| 1.8 | Record created in QA Sessions | Passed | Row `3f904235`: Opened 03:50:07, Submitted 03:51:42. |
| 1.9 | Unverified referral record created | Passed | Row `c55a9fef`: `Awaiting verification` / `Unverified`, created 03:51:42. |
| 1.10 | Record shown on the family's dashboard | Passed | Live run `dda57698` (06:27:07) returned `awaiting: 1` and the entry for that session. Backend output only; rendering not viewed. |
| 1.11 | Manual verification via Fillout Results | Passed | Elaine found session `271a27b5-9b4d-40c1-9b6e-f59419dfd062` in the duplicate form's Results on 2026-11-28 (her report; not seen through tools). It was missed on the first look, so the ID is not easy to find there. The "I verified this" click in QA Admin is tracked under 1.12. |
| 1.12 | Administrator approval | Passed | Run `857c189a` (07:55:25) "verify": `Awaiting verification` → `Pending` / `Manually verified`. Run `ff92bbeb` (07:55:41) "approve": → `Approved`, Reviewed At set, duplicate check returned no other approved row. Database row `c55a9fef` confirms. Both ran through the admin app's editor preview on the published code (snapshot 6467224); the published admin URL itself was not exercised. |
| 1.13 | Approved count increases | Passed | Portal dashboard went from `approved: 0, awaiting: 1` (run `dda57698`, 06:27) to `approved: 1, awaiting: 0` (run `34323b3d`, 07:57:16). |
| 1.14 | Status updates after dashboard refresh | Passed | Same run `34323b3d` on the live portal returned the entry as `Approved` / `Manually verified`. Backend output; the rendered page was seen by Elaine, not through tools. |

## Phase 2 — Edge cases and abuse prevention

| # | Test | Status | Evidence |
|---|---|---|---|
| 2.1 | Clicking a link without submitting | Passed | The original session sat as `Opened` for 95 s with no referral row; the referral was created only at submit. Each open still adds a session row, with no rate limit. |
| 2.2 | Starting and abandoning an enrollment | Not tested | Needs a form interaction. Expected to match 2.1. |
| 2.3 | Refreshing the form repeatedly | Not tested | |
| 2.4 | Submitting twice | Passed (same session) / Failed (same student) | Same session repeated or sent 5 times at once: one row (Run B; Run A made duplicates, fixed in `f9dafba`). Two separate form submissions for one student are not detected: no student data reaches Zite. |
| 2.5 | Same referral code used multiple times | Passed | Runs A and B created several referrals under one code, as intended. |
| 2.6 | Two referrers claiming the same student | Failed | Student Name, Guardian Email and Courses are never filled (empty on row `c55a9fef`; the code never writes them), so there is nothing to compare. Same *session* under a second code is rejected in code but not tested (needs a second family). |
| 2.7 | Same student, different guardian emails | Failed | Same cause as 2.6. |
| 2.8 | Two legitimate siblings from another household | Not tested | Cannot be distinguished from 2.6 without student data. |
| 2.9 | Self-referral | Not tested | Code reading: nothing stops a family from submitting through its own link, and no household data exists to check against. |
| 2.10 | Invalid or nonexistent referral codes | Passed | Run A: bad format, well-formed unknown code and injection-style text all rejected; no rows written. |
| 2.11 | Altering the code in the URL | Passed | Invalid codes rejected (2.10). A lowercased valid code is also rejected. Changing to another *valid* code moves attribution to it, by design. |
| 2.12 | Malformed or fabricated session IDs | Passed (malformed) / Failed (fabricated) | Malformed: Run A stored 36 hyphens and 40 `a`s; Run B rejects them — fixed. Fabricated but well-formed UUIDs are still accepted (see 2.13). |
| 2.13 | Fake events sent directly to backend functions | Passed (fixed 2026-12-05) | Commit `895531e` (portal snapshot 6805728): the browser's "submitted" event now only marks the session; only the Fillout webhook creates a referral. Run F: a made-up UUID reported as submitted left the session `Submitted` and created no referral; test rows deleted. A fake event still adds a session row, with no rate limit. Before the fix, runs A and B: a made-up UUID reported as "submitted" creates a session and a referral in the review queue with no Fillout activity. It stays `Awaiting verification` and does not count as approved, but it inflates the family's "not yet verified" number and the admin queue. No rate limit. |
| 2.14 | One family reading another family's data | Not tested | Needs two signed-in accounts. Code reading: the dashboard filters on the signed-in user's ID, takes no ID from the browser and returns no personal fields. |
| 2.15 | Unauthorized access to the admin app | Not tested | Config: internal access mode, signed-in functions only, no roles defined — any organization member granted the app can approve. |
| 2.16 | Repeated or simultaneous approvals | Not tested | Code reading: counts are computed from rows, so re-approving one row cannot double count. |
| 2.17 | Duplicates after delayed synchronization | Not tested | No synchronization or webhook exists yet. |
| 2.18 | Missing or incomplete student information | Passed (fixed 2026-12-05) | Commit `895531e` (admin snapshot 6805734): approval is refused without a student name and a guardian email. Run F: a blank `Pending` row was refused and stayed `Pending`; the same row with both filled was approved; row deleted. The verifier fills both from the form (3.1). |

## Phase 3 — Attribution reliability

| # | Test | Status | Evidence |
|---|---|---|---|
| 3.1 | Completed submissions verified from trusted data | Passed | Real end-to-end run on 2026-11-29: link opened 19:28:18, form submitted 19:29:39, Fillout's webhook arrived 19:29:40 (run `9acf744f`), and the verifier created referral `59f0bfe6` for submission `c94dd463-4051-42e4-bb07-8b09212e0fe6` as `Pending` / `Webhook verified` with student name and guardian email filled and the session set to `Verified`. No manual lookup or "I verified this" click. Courses were empty because none were selected on the form. One real submission only. History: built as webhook automation "QA Fillout Submission Verifier" (`glbxidshea`), published. Elaine added the webhook to the duplicate form; Fillout's test ping arrived at 19:17:48 on 2026-11-29 (run `112d8f50`) and was correctly ignored (empty submission ID). The ping confirmed the payload layout and the question IDs, and the verifier now reads student fields by those IDs (commit `db135d1`). Still needed: one real test submission through the referral link. Note: the form registers only `id` and `gclid` as URL parameters, not `ref`, so attribution depends on the session the portal records. |
| 3.2 | Integration writes only to the test environment | Passed (simulated) | Run C W1: a payload for another form ID is ignored and writes nothing. The automation's code touches only QA Sessions, QA Referrals and QA Families. |
| 3.3 | Retry behavior | Passed (simulated) | Run C W4: the same delivery sent again returns "unchanged"; one session row, one referral row. |
| 3.4 | Idempotency | Passed (simulated) | Run C W4, W10, W11: repeats, a repeat after approval (status stays `Approved`), and 5 simultaneous deliveries all leave one row with the right state. |
| 3.5 | Out-of-order events | Passed (simulated) | Run C W3: webhook before the portal's "submitted" event creates `Pending` / `Webhook verified`. W9: the late portal event does not downgrade it. W5: portal event first, webhook then upgrades `Awaiting verification` to `Pending`. |
| 3.6 | Duplicate submissions | Passed (simulated) | Run C W11: 5 simultaneous deliveries of one submission produce one referral. Per-student duplicates across different submissions are not checked yet. |
| 3.7 | Submission with no referral link behind it | Passed (simulated) | Run C W6: ignored, nothing written. W7: no portal session but a valid `ref` parameter on the form is credited. W7b: unknown `ref` code ignored. |
| 3.8 | Portal and form report different codes | Passed (simulated) | Run C W8: not verified automatically; referral stays `Awaiting verification` for manual review. |

### Suspicious-submission flags (added 2026-11-29)

The verifier attaches reasons to a verified referral that looks like junk, a bot or gaming. A flag never rejects or approves anything: the referral stays `Pending` and QA Admin shows the reasons. All results below are from Run D (simulated payloads in Fillout's real layout, fictional data, rows deleted afterwards). These partly cover Phase 2 items 2.6, 2.7, 2.9 and 2.18, which keep their statuses until tested with real form submissions.

| # | Check | Status | Evidence |
|---|---|---|---|
| F1 | Clean submission is not flagged | Passed (simulated) | No flags; note reads "Verified automatically". |
| F2 | Completed implausibly fast (under 45 s after opening) | Passed (simulated) | "Form completed 4 seconds after it was opened". |
| F3 | Same student and guardian email as an earlier submission | Passed (simulated) | Flagged despite different letter case. |
| F4 | Same student name, different guardian email | Passed (simulated) | Flagged. |
| F5 | Sibling: same guardian, different student | Passed (simulated) | Not flagged as a duplicate (guardian reuse only flags from 3 submissions). |
| F6 | Guardian email is the referrer's own account email | Passed (simulated) | Flagged. Only catches self-referral when the same email is used. |
| F7 | Filler student name | Passed (simulated) | "aaaa aaaa" flagged. Plausible fake names are not detectable. |
| F8 | Missing student name or guardian email | Passed (simulated) | Flagged. |
| F9 | Burst under one code (5 or more within 10 minutes) | Passed (simulated) | Flagged from the 5th submission onward. |
| F10 | Bot detection inside the form itself (CAPTCHA, behaviour) | Not tested | Not something the verifier can see; it would be a setting on the Fillout form. |
| F11 | Same answer typed into 3 or more fields | Passed (simulated) | Added after the first real submission (one word typed into most fields) came through with no flags. Retest: flagged at 5 fields; a family sharing one last name across student and both guardians is not flagged (commit `586e749`, snapshot 6488474). |
| F12 | Student first and last name identical | Passed (simulated) | Flagged in the same retest. |

Open points from the first real submission: the grade selected was "High School (9–12)", outside the grades 4–8 the program mainly serves, and nothing flags grade level (no rule has been decided). The submission also contained real contact details rather than fictional ones; they sit in Fillout Results and in Zite's run log for run `9acf744f`, and the guardian email is in QA Referrals.

## Phase 4 — Additional form (Uganda)

| # | Test | Status | Evidence |
|---|---|---|---|
| 4.1 | Duplicate Uganda test form exists | Not tested | None is known; the portal hard-codes one form ID. |
| 4.2 | Referrals labeled by form | Not tested | QA Referrals has no form field (QA Sessions does). |
| 4.3 | No duplicate credit across the two forms | Not tested | |

## Phase 5 — Rewards and scalability

| # | Test | Status | Evidence |
|---|---|---|---|
| 5.1 | Milestone thresholds defined in one place | Passed | Run E, path checks (23/23): the prize path lives in `packages/components/lib/rewards.ts`, used by the portal, the admin and the tests. 42 rewards with unique keys; since 2026-12-05 (commit `dcda5a9`) $5 at 10, $10 or Study Kit at 25, $25 or Backpack Kit at 50, $50 or Day Out Kit at 100, matching the website's confirmation page (Run E used the older $5 at 6 and 12, $20 at 50, $40 at 100); one $20 at every multiple of 25 from 125 to 1,000; a separate three-way choice at 1,000; nothing after 1,000. Changing a threshold is a code edit, not an admin setting. |
| 5.2 | New rewards kept separate from lifetime totals | Passed | Run E: all-gift-card lifetime totals are $80, $200, $400, $600, $900 at 100, 250, 500, 750, 1,000. A family with everything through 975 sent got a new batch of $120 (gift card bonus), $20 (jacket) and $20 (Sol Collection). |
| 5.3 | Eligibility calculations | Passed | Run E: 5 approved + 1 pending earned nothing and a claim was refused; approving the 6th made exactly one $5 reward ready. 125 earned $20 with no rank change. 250 earned one $20. The bonus was refused at 999. |
| 5.4 | Reward issuance and duplicate prevention | Passed | Run E: 7 claim attempts for one reward (2 in sequence, 5 at once) left one row. A second choice for an already-claimed reward kept the first. A retried payout batch was empty. A fulfilled claim never re-entered a batch. Re-approving an approved referral was refused and replaying its form webhook returned `unchanged`; the count stayed at 6. |
| 5.5 | Prize claim authorization | Not tested | Code reading only: `claimMyReward` takes the family from the signed-in account, never from the request. Signed-in functions cannot be called from the test runner, so this was not exercised. |
| 5.6 | Guardian approval | Not tested | Staff approval of a claim was tested (5.7). Nothing separate exists for a guardian approving a claim. |
| 5.7 | Claim and fulfillment status changes | Passed | Run E: Chosen → Approved → Fulfilled. Fulfilling before approval was refused; fulfilling a gift card before it was in a batch was refused; a second approval and a second fulfilment changed nothing and the first order reference was kept. Merch never appeared in the payout list, before or after it was marked sent. |
| 5.8 | Large numbers of participants and submissions | Not tested | One fictional family was taken to 1,030 referrals. Many families at once was not tried. |
| 5.9 | Accurate aggregate counts | Passed (portal) | Portal counts now come from a database count: correct at 250, 975, 1,000 and 1,030 in Run E. The admin's per-family counts use the same kind of query but were not run in a test. Both screens list only the latest submissions (25 in the portal, 500 in the admin). |
| 5.10 | Database queries and performance | Not tested | |

### Run E (rewards, 2026-11-29)

Called the reward helpers directly against the QA database with one fictional family (`QAREWARDT001`, made-up students and `example.com` emails), growing it from 5 to 1,030 approved referrals. 99 checks, all passed: 23 on the path definition and 76 against the database. Afterwards all of its rows were deleted (42 claims, 1,030 referrals, 1 session, 1 family) and the tables were confirmed back to the earlier state (2 referrals, 0 claims).

Ran against the sandbox source that became commit `cb125a9`, before it was published. Not covered by Run E:

- Neither screen was opened after the change. The family dashboard's reward block and the admin's claims and payout panels were type-checked and built, not viewed.
- The signed-in functions themselves (`claimMyReward`, `reviewRewardClaim`, `createRewardPayoutBatch`) were not called; the helpers they call were.
- Merch was tested only with the QA-only country `Testland (QA only)`. No real country is marked as verified for any item, so Nigeria, India and Pakistan are offered the gift card alone.
- The three 1,000-level endings were run on one family, with the test deleting the two 1,000-level claims between cases.
- The production workspace was not read. A schema-only look was attempted and blocked.

## Defects

| ID | Defect | Status |
|---|---|---|
| D1 | Session-ID check accepted any 32–40 hex or hyphen characters | Fixed in `f9dafba`, retested (Run B) |
| D2 | Same session ID in different letter case created two referral rows | Fixed in `f9dafba`, retested (Run B) |
| D3 | Simultaneous "submitted" events created duplicate session and referral rows | Fixed in `f9dafba`, retested (Run B) |
| D4 | Fabricated "submitted" events are accepted with no proof from Fillout | Fix built (verifier automation), not yet confirmed with a real Fillout delivery. Fabricated events still create `Awaiting verification` rows; only the webhook can move them to `Pending` automatically |
| D5 | No student or guardian data is stored, so per-student deduplication, self-referral and sibling rules cannot be enforced | Partly addressed: the verifier stores student name, guardian email and courses when it can find them. The questions are now matched by ID from Fillout's test ping (student first and last name, first guardian email, live and self-paced courses); not yet seen with real answers. No deduplication rules built yet |
| D10 | The verifier trusts anything posted to its URL; the URL is its only password | Open — keep the URL out of files and chat logs; consider a shared-secret check if Fillout can send one |
| D6 | Review history is thin: "verify" stores a note saying the ID was matched without capturing any proof, and "approve" overwrites that note (seen on row `c55a9fef`). The database's own "updated by" column holds the last editor's user ID, but the app records no reviewer and keeps no per-step history | Open |
| D7 | An approved referral cannot be reversed | Open |
| D8 | Counts are computed from capped row lists (300 / 500) | Open |
| D9 | No rate limit on the public session-recording function | Open |
