# Quickstart

From zero to a concierge in your team channel in ~20 minutes. Four env vars, one config file, one Slack manifest.

> **Easier path:** open this folder in Claude (Cowork or Claude Code) and type `go` — a guided
> wizard ([SETUP.md](SETUP.md)) interviews you, writes the config, and walks you through keys,
> Slack, and deploy, including a staging acceptance test. This page is the manual version.

## 1. Configure the event

Edit [`concierge.config.ts`](concierge.config.ts) — it's the only file you touch:

- Agent name, team name, persona (pick a preset or write your own)
- Event name, dates, timezone, key facts
- Conference MCP URL, if your event publishes one
- Coverage-doc ID (make the Google Doc "anyone with link: view" — and keep sensitive strategy out of it, it's link-readable by design)
- Optionally: `firmContext` and your roster, for firm-aware answers and personalization. Both ship empty on purpose — your company strategy and your teammates' inside jokes stay in your private deployment. Don't write these by hand: run the bundled [`enrich-agent-context`](enrich-agent-context/) skill, which interviews you and applies the safety filter (everything in these blocks can be paraphrased back into the channel).

## 2. Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/YOUR-ORG/confkit/tree/main/conf-bot&env=ANTHROPIC_API_KEY,SLACK_BOT_TOKEN,SLACK_SIGNING_SECRET,SLACK_CHANNEL_ID&project-name=conf-bot)

The button prompts for the four required env vars. You won't have the two Slack values until step 3 — enter placeholders, then update them in Vercel → Settings → Environment Variables and redeploy. (Or deploy manually: `npm i -g vercel && vercel --prod`.)

Then attach a **Blob store** to the project (Vercel → Storage → Create → Blob) — that's where notes and memory live. `BLOB_READ_WRITE_TOKEN` is injected automatically.

> **Heads-up:** Slack must use your project's public URL (e.g. `your-app.vercel.app`). Team-scoped aliases can sit behind Vercel Deployment Protection, which blocks Slack's webhooks — if event delivery fails with 401s from Vercel, that's why.

## 3. Create the Slack app

1. [api.slack.com/apps](https://api.slack.com/apps) → Create New App → **From a manifest** → the dialog **defaults to JSON**: paste [`slack-app-manifest.json`](slack-app-manifest.json) (or toggle to YAML and paste [`slack-app-manifest.yaml`](slack-app-manifest.yaml) — pasting YAML into the JSON tab errors). The manifest registers a modern Slack **agent** (`agent_view`), not a legacy bot; the Agents feature requires a paid Slack plan — on a free plan, remove the `agent_view` block, `assistant:write` scope, and `message.im`/`app_home_opened` events first
2. Grab **Signing Secret** (Basic Information) and **Bot Token** (`xoxb-…`, OAuth & Permissions after installing to workspace) → set both in Vercel, redeploy
3. Set the Event Subscriptions **request URL** to `https://YOUR-APP.vercel.app/api/slack/events` — it must verify (the endpoint answers Slack's challenge once deployed with the signing secret)
4. Invite the bot to your channel; put the channel's ID in `SLACK_CHANNEL_ID`
5. Optional: run `avatar/gen_avatar.py` for a profile picture that matches your event's colors

## 4. Try it

In the channel:

- `@Concierge what's the keynote time?` — Q&A (grounded in the conference MCP if configured)
- `@Concierge where should I be at 2pm?` — coverage-plan answers
- `note: the checkout API deprecation is real, Q1 2027` — ✅ captured, attributed, recap'd at day's end
- `@Concierge organize all notes by session and person` — retrieval: the agent reads the full note archive and compiles it
- `@Concierge digest now` / `recap now` / `check in` / `notes today` / `export notes` — manual triggers, which work any day — see below

**After the event, the archive is the product.** Every captured note stays retrievable: ask the agent to compile, organize, or search them ("what did we learn about POS?", "everything Kenny noted"), or use `export notes` for a deterministic dump grouped by day and person, formatted for copy-paste into a debrief doc.

**Scheduling rule of thumb:** scheduled behaviors gate on event dates; user-invoked behaviors never do. The crons fire daily but post only on the dates in `concierge.config.ts` — deployments typically go live days before the event, and nobody wants a "zero notes today" nag before day one. Manual commands are intentionally ungated so testing and demos work any day.

## 5. Going live for real

- Test in a private staging channel first; when you move to the team channel, swap `SLACK_CHANNEL_ID` and set fresh `NOTES_BLOB_KEY` / `MEMORY_BLOB_KEY` values so notes and memory start clean
- Check the cron times in `vercel.json` against your event's timezone (they're UTC)
- After the event: rotate/expire the Anthropic key, delete the Vercel project, uninstall the Slack app. Calendar the teardown before the conference — future-you is busy.

## How it fits ConfKit

The coverage doc this agent live-fetches is the artifact the [`coverage-map`](../conf-skills/coverage-map/) skill produces. The notes it captures feed the shared debrief doc from [`execution-and-debrief`](../conf-skills/execution-and-debrief/). The agent is the conference-time ops layer; the skills are the planning layer.
