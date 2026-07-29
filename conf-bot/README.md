# conf-bot

Your team's conference agent — knows the schedule, knows your coverage plan, nags like a manager.

A Slack agent built on the [Claude Agent SDK](https://docs.claude.com/en/api/agent-sdk/overview), deployed on Vercel. Born as "Dot," the concierge a Shopify agency ran for their team at dot dev 2026, built on the official conference MCP Shopify published for attendees — then abstracted so you can point it at any event.

## What it does

- **Conference Q&A** — grounded in your event's official conference MCP (sessions, speakers, venue), never guessing
- **Coverage-plan answers** — live-fetches your team's coverage doc from Google Docs (5-min cache; edit the doc, no redeploy). "Where should I be at 2pm?" gets a real answer
- **Note capture** — anyone types `note: …`, the agent files it with attribution and a permalink, ✅ confirms
- **Morning digest** — per-person session assignments for the day, slot conflicts, one practical tip
- **Evening recap** — the day's notes, grouped by theme, attributed, with implied follow-ups
- **Team memory** — remembers confirmations and commitments across days; check-in roll calls don't re-nag people who already answered
- **Firm awareness** — an optional `firmContext` briefing plus per-attendee lenses and objectives let the agent connect sessions to *your* strategy, not just the schedule. Build both with the bundled [`enrich-agent-context`](enrich-agent-context/) skill — it interviews you and applies the channel-safety rules
- **A persona** — configurable, with presets: *neurotic manager*, *deadpan concierge*, *plain professional*. The bit never compromises the information.

## Setup

Open this folder in Claude (Cowork or Claude Code) and type **`go`** — the [`SETUP.md`](SETUP.md) wizard interviews you, writes the config, walks you through the Anthropic key, the Slack agent app, and the Vercel deploy, then runs an acceptance test in a staging channel before promoting to your team channel. Manual path: [`QUICKSTART.md`](QUICKSTART.md).

Everything event-specific lives in one file, [`concierge.config.ts`](concierge.config.ts). It registers as a modern Slack agent (`agent_view` — Messages-tab threads, DM support), with a channel-first design that also works on free Slack plans.

## Architecture

```
Slack Events API ──► api/slack/events.ts   (verify, ack <3s, waitUntil)
                        │
                        ├─ mentions/thread replies ──► src/agent.ts (Agent SDK)
                        │       ├─ conference MCP (http)     schedule truth
                        │       ├─ coverage doc (live fetch) team plan
                        │       └─ memory tool (Vercel Blob) cross-day facts
                        └─ note: messages ──► src/notes.ts (Vercel Blob)

Vercel Cron ──► api/cron/{morning,evening}.ts  (conference days only)
```

Stateless by design: serverless invocations share nothing, so thread context comes from the Slack thread itself, and persistence is two small JSON blobs.

One design principle worth knowing: **scheduled behaviors gate on event dates; user-invoked behaviors never do.** Crons check `config.event.dates` (in the event's timezone) and skip quietly off-schedule; manual commands (`digest now`, `recap now`, `check in`, `notes today`, `export notes`) always work, so you can test and demo any day.

**Notes are retrievable, not just captured.** The agent has a `retrieve_notes` tool (filter by date, author, or keyword — or omit filters for the whole archive) and is told in-prompt that the archive exists, so post-event questions like "organize all notes by session and person" work rather than producing an apology. `export notes` gives a deterministic, copy-paste-ready dump grouped by day and person, with no model involvement.

## Part of ConfKit

This agent is the execution layer of a larger operating system for conference attendance — see the [repo root](../README.md) for the planning skills that produce the coverage doc this agent runs on.
