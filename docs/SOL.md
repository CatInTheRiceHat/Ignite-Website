# Sol in Ignite

Sol now belongs to this repository and the existing Ignite Vercel project. The website mounts its local widget from `src/main.tsx`; requests use this site's `/api/status` and `/api/chat`. No second website or separate Sol deployment is needed. The old external script has been removed from `index.html`.

## Files and editing

- `src/sol/widget/`: interface, Shadow DOM loader and scoped styles.
- `src/sol/shared/`: approved destination IDs, safe URL resolution and bounded request/reply contracts.
- `server/sol/`: Claude API (Anthropic Messages API through the official SDK), shared website data, generated public page content and shared Redis rate limits.
- `api/chat.ts`, `api/status.ts`: Vercel entrypoints. Existing `api/apply.ts` remains in place.
- `public/mascots/Idle.webp`, `Logo.png`, `Mascot.png`: original Ignite artwork. `Idle.webp` is the 11 MB `Idle.gif` at the size of the button; reduced-motion users receive the static logo.
- `config/*sol*`, `tests/sol/`, `scripts/dev-sol.ts`: checks, builds and local development.

The launcher stays closed until clicked. Header, greeting, quick-action labels and input text are centered. The header uses primary orange `#F07B2A` with white text and a dark halo for contrast. Sparkle decorations and the trash button are removed. Closing preserves history; reload discards it. Nothing stores transcripts in browser storage or a database.

## Local development

Use Node 22.12 or later in the 22.x series. Install with `npm install`. Merge the empty/example settings from `config/sol.env.example` into ignored `.env.local`; preserve any existing Ignite credentials. Run `npm run dev`, then open `http://127.0.0.1:5173`. Set `SOL_DEV_PORT=5175` to choose another port, and include that exact origin in `ALLOWED_ORIGINS`.

The dev script serves Ignite plus Sol's two API endpoints. It does not implement the unrelated application/email endpoint locally; use `vercel dev` for that workflow. With missing Sol configuration, real replies are visibly unavailable and the verified quick links still work. Successful replies are never faked outside tests.

## Move production configuration, then deploy

1. In Vercel, open the **existing Ignite website project**, then Settings → Environment Variables. Copy the Sol project's server settings into Ignite, selecting Production and any Preview environments you intend to use. Keep Ignite's existing Supabase/email variables.
2. Required: `ANTHROPIC_API_KEY` (create one in the Claude Console at https://platform.claude.com), `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `RATE_LIMIT_SALT`, `WEBSITE_BASE_URL`, `ALLOWED_ORIGINS`. Never use a `VITE_` prefix for credentials. Nothing in this repository contains real values.
3. Set `WEBSITE_BASE_URL=https://ignitefindyourfire.org`. Set `ALLOWED_ORIGINS=https://ignitefindyourfire.org`, adding any other actual served origins as comma-separated exact origins with no trailing slash. Explicitly add each preview URL before testing that deployment. A blanket `*.vercel.app` or `*` is not allowed.
4. Copy the same Redis credentials, `RATE_LIMIT_SALT`, `RATE_LIMIT_NAMESPACE` (normally `sol`), `DAILY_REQUEST_CAP`, `RATE_LIMIT_PER_MINUTE` and `GLOBAL_RATE_LIMIT_PER_MINUTE` from the old deployment. Keeping the namespace and salt preserves shared limits during the transition. Do not reset the cap by inventing a new production namespace. Local development should use a separate namespace such as `sol-ignite-local`.
5. `ANTHROPIC_MODEL` defaults to `claude-haiku-5-5`, the fastest, lowest-cost Claude model, suited to short navigation replies. Any replacement must support structured outputs and the `effort` setting (for example `claude-sonnet-5-5` or `claude-opus-5-5`). Default budgets: 10 requests/visitor/minute, 60 globally/minute, 500/day. `RATE_LIMIT_SALT` must be a random secret of at least 32 characters; reuse the existing value during migration. Optional rate settings accept positive integers only.
6. Set the Ignite Vercel project to **Node 22.x**, Vite, build command `npm run build`, output `dist`, repository `CatInTheRiceHat/Ignite-Website`. Keep the project/domain association. Merge/deploy the reviewed feature branch using the usual Ignite workflow. The checked-in Vercel routing serves assets and APIs before website routes; both chat functions have 30-second limits.
7. Check `https://ignitefindyourfire.org/api/status` returns `available: true`. Open the actual website, click Ask Sol, and ask a short program question. Check Program/FAQ navigation, an unsupported question and Moodle help. An unavailable notice means configuration or a provider/protection failure needs attention; it is not a successful reply.
8. Only after this deployment is verified should you remove the old **Sol Vercel project** and archive/delete **Sol-Website**. Deleting GitHub alone does not remove the old Vercel deployment. Keep a backup/history if wanted. Do not delete the Ignite project or the shared Redis database.

No integration snippet is needed for Ignite: `src/main.tsx` mounts Sol directly, using the current origin for the backend and site links. Optional embeds elsewhere can still load `https://ignitefindyourfire.org/sol.js` and call `Sol.mount({ backendUrl: 'https://ignitefindyourfire.org', websiteBaseUrl: 'https://ignitefindyourfire.org', loadFonts: false })`; add their exact origin to the backend allowlist first.

## Verified knowledge and refresh

Reviewed public source at Ignite revision `4695804e4785f9e16074b0ddcaa04268d971238c` on 2026-10-11, including `src/App.tsx`, `src/pages`, `src/lib/links.ts`, `src/config/records.ts`, `src/data/program.ts` and the style guide. This replaces Sol's obsolete summer-program snapshot.

| Entry | Public source and approved destination |
| --- | --- |
| About | `src/pages/About.tsx`, `src/data/program.ts` → `/about`: student-led practical life skills, free-learning mission, courses in development. |
| Formats and catalog | `src/pages/Program.tsx`, `src/data/program.ts` → `/program`: 20 developing plans, 3 live and 17 independent; planned two-week live and six-week independent formats. All are plans, with no confirmed launch/enrollment schedule. |
| Eligibility and enrollment | `src/pages/FAQ.tsx`, `src/data/program.ts` → `/faq`, `/program`, verified contact: Ignite welcomes all students, with no grade-range restriction. Course-specific prerequisites, certificates and enrollment remain unconfirmed. The old student Google Form has been removed from Sol's allowlist. The former `/apply` page redirects to `/program`. |
| Founders, team and hiring | `src/data/mentors.ts`, `src/pages/Mentors.tsx`, `src/pages/Hiring.tsx`, `src/lib/links.ts` → `/team`, `/hiring`, `https://forms.gle/wV8e5edRNVNpUJvt7`: cofounders, names, roles, schools, education and profile course associations reuse the website's roster, preserving current/former staff. Sol answers with these facts directly and offers navigation alongside the answer. Hiring roles and conditional payouts reuse `src/data/internRoles.ts`: $250 per approved completed course developed, $100 per course mentored through completion, sponsor payouts subject to signed agreements and received funds, and marketing/miscellaneous payouts agreed before work. Preserve all conditions; do not invent deadlines, eligibility or guaranteed earnings. Verify any deployed `VITE_INTERN_FORM_URL` override and update Sol's approved destination if it changes. |
| Records and results | `src/config/records.ts`, `src/pages/Records.tsx` → `/records`: historical Summer 2026 figures (110 students, 295 course enrollments, 77 schools, five countries/regions, ten cohorts, three weeks, ten mentors) and Cleanse Nonprofit, Nice Tea campaign, basil-growth work. The former `/statistics` route redirects to Records. |
| Learning and help | `src/lib/links.ts`, `src/components/program/ProgramNextSteps.tsx`, FAQ/Hiring → `https://learn.ignitefindyourfire.org` and `mailto:ignitefindyourfire@gmail.com`. The learning hub is a Moodle sign-in destination. Sol has no access to accounts, lessons, grades or student information. |

Sol uses both shared catalog/team data and actual rendered public page text. `scripts/index-sol-site.ts` renders the eight public pages with the same components and data as the website, extracting readable text while excluding scripts, attributes, icons and hidden animation counters. It regenerates `server/sol/site-content.ts` automatically before `npm run build` and when the local dev server starts. Requests retrieve up to three relevant pages using the current question, recent user context and structured source matches, so page details outside the summary keywords are available. Page text takes precedence over a differing summary. Runtime requests need no external website fetch, and server credentials and private services are not indexed.

To refresh manually, run `npx tsx scripts/index-sol-site.ts`; `npx tsx scripts/refresh-sol-knowledge.ts` also collects source in ignored `.reference/sol-review/` and regenerates the page index. Review `server/sol/knowledge.ts`, destination allowlist and this table for summary or navigation changes. Add new public routes to the index's page list; tests check route coverage. Restart the local dev server after editing public content or server knowledge. New URLs still require source review. Run the checks below before deploying. Never add facts from private systems or infer availability from a course plan.

## Sol in Moodle

`api/mentor.ts` (`server/sol/mentor.ts`, `server/sol/mentor-http.ts`) is a separate endpoint for the Moodle plugin `local_ignite_sol`; the website widget does not use it. It accepts only requests signed with `SOL_MENTOR_SECRET` (HMAC-SHA256 over the time and the payload, within five minutes), answers `GET` with `{"available": true}` or `false`, and stays closed while the secret or `ANTHROPIC_API_KEY` is missing. It answers chat questions, summarizes a page, checks handed-in work, checks forum posts and comments, answers comments under lessons, and keeps no transcript: Moodle holds the record.

`SOL_MENTOR_MODEL` defaults to `claude-opus-5-5`, with the Claude API's server-side refusal fallback switched on for the models that support it. `claude-haiku-5-5` costs about a fortieth as much per token and is a one-line change in Vercel. Replies are structured output, capped at 4,096 tokens; a chat call times out after 25 seconds with one retry and a work check after 50 seconds, inside the function's 60-second limit. A request may be up to 4.4 MB so that a student's PDF pages and photos fit. Setup and the Moodle side are in `moodle/SYNC.md` under "Sol virtual mentor".
## Checks and protection boundaries

Run `npm test`, `npm run build`, then `npm run test:browser` (install browsers once with `npx playwright install chromium webkit`). Tests include compiled plain-Node API startup, valid/unsupported answers, unknown IDs, missing config, failures, oversized input, rate limiting, malicious text, keyboard/focus, reduced motion and desktop/phone layouts. Browser successes use explicit fixtures; real credentials are disabled for those tests. Four optional real-Redis concurrency checks require `REDIS_SERVER_BIN` and `REDIS_CLI_BIN`; otherwise they skip.

Input is limited to 1,000 characters, six history messages/4,000 total history characters, 16 KB request bodies; model output is capped at 1,024 tokens (the cap also covers the model's brief internal reasoning, requested at low effort) and validated against approved IDs. Only relevant approved knowledge is sent. Visitor messages and history are untrusted. Responses render as text, never HTML. Server calls time out (Redis 3 seconds, Claude 15, one attempt with no automatic retry); configuration/protection outages fail closed. No full conversation or provider error payload is logged. Requests are subject to Anthropic's API data retention and usage policies.

Redis atomically reserves per-visitor, global-minute and daily budgets across serverless instances, with HMAC-hashed IPs and expiring counters. CORS/origin checks are not authentication: non-browser clients can forge Origin. Shared server limits and daily caps protect request budgets; CORS alone does not prevent abuse. All keys remain server environment variables.

References: [Claude Messages API](https://platform.claude.com/docs/en/api/messages), [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [Vercel configuration](https://vercel.com/docs/project-configuration/vercel-json), [Node functions](https://vercel.com/docs/functions/runtimes/node-js), [Upstash REST](https://upstash.com/docs/redis/features/restapi).

## Migration verification

Validated with Node 22.23.3: 33 backend/knowledge/compiled-startup tests passed, including all four real Redis concurrency checks against a disposable local Redis. All 27 browser cases passed across desktop Chromium, small-phone Chromium and iPhone WebKit, including the three integrated route/history cases. Open-panel axe scans had zero violations. The production website and optional loader built successfully. Real local OpenAI requests for current course plans and an unsupported topic returned valid approved navigation. Built client files contain no server credential values or old Sol deployment dependency.

Vite was updated from 5 to 6.4.4 to support the current test tooling; React remains on Ignite's existing 18.x version. Dependency audit reported 23 advisories (16 high, six moderate, one low), down from the original Ignite lockfile's 25; no critical advisories. Those remaining website dependencies were not broadly migrated as part of moving Sol. Production deployment/configuration still requires the Vercel steps above and has not been verified for this branch. The existing live Sol and Ignite projects remain available during review.

On 2026-11-26 Sol moved from the OpenAI Responses API to the Claude API (`claude-haiku-5-5`); the results above predate that change. The backend tests, lint and build pass with the Claude request shape, and real local Claude requests for current course plans and an unsupported topic returned valid approved navigation in one to two seconds. Production still needs `ANTHROPIC_API_KEY` in Vercel and step 7 above after deploying.