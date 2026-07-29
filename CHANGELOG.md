# Changelog

## v1.2.0 — 2026-07-28

Note retrieval. Captured notes are now readable by the agent, which makes the archive useful after the event — the point at which a conference agent earns its keep.

### Problem

Notes were write-only from the agent's perspective: the `note:` handler persisted them, and the evening recap read a single day's worth, but the agent had no way to query the archive. Asked to compile or search notes after the event, it correctly observed they weren't in its context and incorrectly concluded they were unavailable — then asked the team to paste them back. No data was ever lost; it was purely a missing retrieval path.

### Solution

- **`retrieve_notes` tool** — the agent can query the archive by date, author, keyword, or any combination; omitting filters returns everything. The tool description instructs the agent never to claim notes are unavailable without calling it first. (`conf-bot/src/agent.ts`)

- **Archive awareness in context** — every prompt now opens with archive status (note count, dates covered, contributor count), and a `NOTES ARCHIVE` prompt section directs the agent to retrieve rather than ask, including guidance for "organize by session and person" requests. (`conf-bot/src/agent.ts`, `conf-bot/src/notes.ts`)

- **`export notes` command** — a deterministic full dump grouped by day then author, auto-chunked under Slack's message limit, with no model involvement. A complete, copy-paste-ready archive is always one command away regardless of agent behavior. (`conf-bot/api/slack/events.ts`, `conf-bot/src/notes.ts`)

- Docs updated (README, QUICKSTART, SETUP) to cover post-event retrieval and the new command.

### Design principle

Storage without retrieval is not memory. Any data the agent writes should have a corresponding tool for reading it back, and the agent should be told in-prompt that the store exists — otherwise it will reason from its context window alone and conclude the data is gone.

### Upgrade notes

Pull v1.2.0 and redeploy. No configuration or scope changes required; existing note archives are read as-is.

## v1.1.0 — 2026-07-15

Reliability and identity patch, based on production use at DotDev 2026.

### Fixed

- **Incomplete responses on large requests.** Requests requiring many conference-MCP lookups (e.g., descriptions and speaker bios across many sessions) could exhaust the agent's tool-call budget mid-run, causing the bot to post a mid-work fragment ("Let me search for…") with no answer following. The agent loop's result status is now checked: on a non-successful result, the bot either delivers the substantive partial answer with a clear continuation offer, or asks the user to narrow the request. The turn budget is also raised (12 → 24), and the system prompt instructs the agent to batch broad requests and offer follow-ups rather than over-fetching. (`conf-bot/src/agent.ts`)

- **Sender misattribution.** Messages were passed to the agent without sender identity, leaving the model to infer who was speaking — which produced misattributed confirmations. Every message is now labeled `From <@USERID>:` at all three entry points (mentions, DMs, thread replies), and the system prompt treats that label as the only valid attribution source. (`conf-bot/api/slack/events.ts`, `conf-bot/src/agent.ts`)

### Added

- **Workspace user directory.** The agent now resolves Slack IDs to names automatically via `users.list` (hourly cache), so it never asks a person to confirm their own identity. Requires the new `users:read` bot scope (added to both app manifests); degrades gracefully without it. Existing installs: add the scope under OAuth & Permissions and reinstall the app. (`conf-bot/src/slack.ts`)

- **Voice standards.** The system prompt now sets response-quality standards: no narrated actions, no reflexive agreement, single-clause corrections. (`conf-bot/src/agent.ts`)

### Upgrade notes

1. Pull v1.1.0 and redeploy.
2. Add the `users:read` scope to your Slack app (OAuth & Permissions → Bot Token Scopes) and reinstall it to your workspace. If Slack rotates your bot token, update `SLACK_BOT_TOKEN` in your deployment environment.

## v1.0.0 — 2026-07-14

Initial release: conference agent (Slack events + Vercel), coverage-plan live fetch, note capture, scheduled digests with event-date gating, persistent memory, check-in roll calls, configurable persona via `concierge.config.ts`, planning skills, and playbook.
