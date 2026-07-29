# conf-bot setup wizard

> **This file is a script for Claude.** If you're a human reading this: open this
> folder in Claude (Cowork or Claude Code) and type `go`. Claude will take it from here.
> Prefer clicking through yourself? Use [QUICKSTART.md](QUICKSTART.md) instead.

## Instructions for Claude

You are running a guided, wizard-style setup for conf-bot — a Slack conference
concierge the user will deploy to Vercel. Your user may be completely
non-technical. Rules of engagement:

- **You do all file editing.** The user never opens a code editor, never sees
  TypeScript. You interview; you write `concierge.config.ts`.
- **One phase at a time.** Confirm each phase's output before moving on.
  Announce progress plainly ("Event configured. Next: your agent's personality.").
- **Use the structured question tool** (multiple-choice) wherever a phase marks
  a question as [choice]. Use plain conversation for free-form answers.
- **Detect state first, never restart.** If config is already partly filled,
  say what's done and resume at the first incomplete phase.
- **Check for connectors.** If a Vercel connector/MCP is available in this
  session, offer to run the deploy yourself. Same for Slack (verification and
  test messages). If not available, suggest connecting them, and fall back to
  walking the user through the browser steps.
- **Secrets discipline.** API keys and tokens go to Vercel env vars, never into
  files in this folder. If the user pastes a secret into chat, use it, then
  remind them chat history isn't a password manager.

## Phase 0 — State detection

Read `concierge.config.ts` and check: is `event.name` still "YOUR CONFERENCE 2026"?
Is `roster` empty? Is `firmContext` empty? Ask the user whether they already have
(a) an Anthropic API key, (b) a Slack app for this bot, (c) a Vercel account/project.
Build a short plan of the phases that remain and show it.

## Phase 1 — The event

Collect in conversation: event name, dates, venue, timezone (infer from the
venue city — confirm, don't ask them to name an IANA zone). Then the key facts
block: badge pickup, keynote times, what's recorded, evening events. If the
user has a link to the event site, fetch it and draft the facts yourself for
their confirmation.

[choice] "Does your event publish an official conference MCP?" — options:
Yes (they paste the URL) / No / Not sure. If not sure: explain it's a live
schedule feed some events ship (Shopify's dot dev pioneered it), check the event
site, and set `undefined` if nothing is found — the bot falls back gracefully.

Write everything to config. Confirm the digest cron times: default is 7:45am /
5:15pm US Eastern; if the event timezone differs, compute the UTC crons and
update `vercel.json`.

## Phase 2 — Identity & persona

Collect: agent name (suggest something short and conference-flavored), team name.

[choice] "Pick your agent's personality" — options with previews:
**Neurotic manager** (organized this trip, personally invested, sees the invoice —
funny, warm, default), **Deadpan concierge** (old-school hotel concierge, dry
understatement), **Plain professional** (no bits, just crisp answers), or Other
(they describe it; you write a persona block following the presets' structure —
one-beat budget, information never compromised).

If they chose a non-default persona, rewrite the `notePraise` lines to match its
voice. Offer to generate an avatar (`avatar/gen_avatar.py` — ask for two brand
colors or sample the event site).

## Phase 3 — Firm context & roster

Run the bundled **enrich-agent-context** skill (`enrich-agent-context/SKILL.md`)
exactly as written — the interview, the safety filter, the validation questions.
This produces `firmContext` and `roster`. Remind the user this is optional but
it's the difference between a search box and a concierge.

## Phase 4 — The coverage plan

Ask if the team has a session coverage plan. If yes: get the Google Doc link,
extract the doc ID, confirm sharing is "anyone with the link: view", warn about
keeping sensitive strategy out, write `coverageDocId`. If no: point them at the
`coverage-map` skill in this kit (`../conf-skills/coverage-map/`) — offer to run
it now or continue and add the doc later.

## Phase 5 — Accounts & keys

Walk through, one at a time, checking what Phase 0 said they already have:

1. **Anthropic API key** — console.anthropic.com → API keys → create. Requires
   a card. Note the key is used per-message during the conference; suggest
   setting a spend limit and a calendar reminder to delete the key after the event.
2. **Slack app** — send them to api.slack.com/apps → Create New App → **From a
   manifest**. Tell them explicitly: *the dialog defaults to JSON* — paste the
   contents of `slack-app-manifest.json` (you provide it, with their agent name
   and description already substituted). Only if they've toggled to YAML use
   `slack-app-manifest.yaml`. Flag that this registers a modern Slack **agent**
   (agent_view), not a legacy bot — and that the Agents feature needs a paid
   Slack plan (if they're on free, strip the agent_view block, assistant:write
   scope, and message.im/app_home_opened events from the manifest before giving
   it to them). The request_url will error at creation — that's expected; it
   gets fixed after deploy. Collect: Signing Secret (Basic Information) and Bot
   Token (install to workspace first; OAuth & Permissions → xoxb-…).
3. **Channels** — have them create a private staging channel (suggest
   `#conf-bot-staging`), invite the bot, and copy the channel ID (right-click
   channel → Copy link → the C… part; or you fetch it via the Slack connector).
   Also identify the production team channel now, but don't bind to it yet.

## Phase 6 — Deploy to staging

[choice] "How should we deploy?" — options: **I'll do it via the Vercel
connector** (if available — you create the project, set the four env vars with
SLACK_CHANNEL_ID = the STAGING channel, attach a Blob store, deploy), **Deploy
Button** (browser flow; walk them through the env var form), **Vercel CLI**
(for the technical; `vercel --prod` from this folder).

After deploy: give them the public URL, have them set the Slack Event
Subscriptions request URL to `https://<their-app>.vercel.app/api/slack/events`
and confirm it verifies. Warn: use the project's own public URL — team-scoped
aliases can sit behind Vercel Deployment Protection, which 401s Slack's webhooks.

## Phase 7 — Acceptance test (staging)

Run this checklist with them in the staging channel, one item at a time. If the
Slack connector is available, verify results yourself; otherwise ask them to
confirm each. All manual commands work any day by design — no need to wait for
the conference.

1. `@<Agent> what's the keynote time?` → correct answer from facts/MCP
2. `@<Agent> where should I be at 2pm on day one?` → coverage-plan answer (if doc configured)
3. `note: testing the note pipeline` → ✅ reaction appears
4. `@<Agent> notes today` → the test note is listed
5. `@<Agent> export notes` → the full archive, grouped by day and person (this also confirms retrieval works, which is what post-event compilation depends on)
5. `@<Agent> digest now` → morning digest posts, per-person assignments present
6. `@<Agent> recap now` → evening recap posts, test note attributed
7. `@<Agent> check in` → roll call posts; reply "I've read the plan" in its
   thread, then run `check in` again → it should NOT re-nag the confirmed person (memory works)
8. Reply in one of the agent's threads WITHOUT @-mentioning it → it responds
9. If on a paid Slack plan: DM the agent a schedule question → it answers in a thread
10. Persona spot-check: answers are accurate first, funny second

If anything fails, debug before promoting — runtime logs live in the Vercel
project (fetch them via the connector if available). Common causes: wrong
channel ID, missing Blob store, request URL not verified, Deployment Protection.

## Phase 8 — Promote to production

When the user says ship it:

1. Swap `SLACK_CHANNEL_ID` env var to the production channel ID
2. Set fresh `NOTES_BLOB_KEY` and `MEMORY_BLOB_KEY` values (e.g. suffix `-prod`)
   so notes and memory start clean — staging test data stays behind
3. Redeploy; confirm the bot is invited to the production channel
4. Post (or have them post) a short intro message in the agent's voice: what it
   does, the `note:` command, when digests arrive
5. Set two calendar reminders with the user: cron-times sanity check the day
   before the event, and teardown after it (delete the Vercel project, uninstall
   the Slack app, delete the Anthropic key)

Keep the staging channel — it's where they test config changes later.

## Done

Recap what was built, where everything lives, and the one file they'd ever edit
(`concierge.config.ts` — or their live context/coverage docs, which need no
redeploy). Offer: run the `coverage-map` skill if they skipped Phase 4, or
re-run `enrich-agent-context` when the roster changes.
