# bf-confkit

<img src="docs/dot-demo.png" alt="Dot, a conf-bot deployment, answering a team member in Slack: it resolves a slot conflict between two overlapping sessions using the team's coverage plan — times, rooms, primary/secondary assignments, and the open prompt each person carries in." width="640">

*Dot — the conf-bot deployment we ran at Shopify's dot dev 2026, built on the official conference MCP Shopify published for attendees. One question gets the schedule, the coverage plan, and the reason you're in the room.*

## Executive summary

Treat conference attendance like a delivery project — outcomes, staffing, a coverage plan, and a debrief that ships artifacts. bf-confkit packages that operating system in three pieces:

| Piece | What it is | When you use it |
|---|---|---|
| [`conf-playbook/`](conf-playbook/) | The framework — three phases, fifteen principles | Read once, argue with, adopt |
| [`conf-skills/`](conf-skills/) | Three Claude skills that walk you through planning | 90 days out → schedule drop → wheels-down |
| [`conf-bot/`](conf-bot/) | A Slack concierge agent for the conference itself | The event days |

The short version of the framework: attendance planned around outcomes, seats, lenses, and artifacts returns measurably more than attendance planned by habit. Read [`conf-playbook/framework.md`](conf-playbook/framework.md) for the full approach.

## conf-skills

Each phase of the planning cycle is a separate skill, invoked at a distinct moment:

| Skill | When | Ends with |
|---|---|---|
| [`attendance-strategy/`](conf-skills/attendance-strategy/) | 60–90 days out — "who should we send?" | Locked roster + leadership memo |
| [`coverage-map/`](conf-skills/coverage-map/) | Schedule drop — "the agenda is live" | Coverage doc: every session owned or deliberately skipped |
| [`execution-and-debrief/`](conf-skills/execution-and-debrief/) | Pre-travel through post-conference | Prep done, ops covered, debrief that ships artifacts |

They're deliberately separate: if your roster is already locked, you shouldn't have to re-answer attendance questions to get a coverage map.

**Install:** copy the three folders from `conf-skills/` into your skills directory (`~/.claude/skills/` for Claude Code, or add via Settings → Capabilities in Claude desktop). Each skill references `conf-playbook/framework.md` — copy it alongside, or vendor it into each skill folder.

## conf-bot

A deployable conference concierge built on the Claude Agent SDK (TypeScript), running on Vercel. Point it at your event's conference MCP and your coverage doc, bind it to a Slack channel, and it handles the in-conference correspondence layer:

- Conference Q&A grounded in the event's official MCP
- Live-fetched coverage plan from a link-readable Google Doc (the doc stays the source of truth — edit it, no redeploy)
- `note:` capture with attribution and permalinks
- Morning digest with per-person assignments; evening notes recap
- Persistent memory — check-in roll calls that don't re-ask people who already confirmed
- Configurable persona (ships with presets: neurotic manager, deadpan concierge, plain professional)
- Firm awareness — a bundled `enrich-agent-context` skill interviews you and writes the firm-context + roster config, so the bot connects sessions to your strategy, not just the schedule

**Setup is a conversation:** open this folder in Claude (Cowork or Claude Code) and type `go` — a guided wizard configures everything, walks you through keys/Slack/Vercel, and runs a staging acceptance test before your team ever sees the bot. All event-specifics live in one file: `conf-bot/concierge.config.ts`. Manual path: [`conf-bot/QUICKSTART.md`](conf-bot/QUICKSTART.md).

**How the pieces connect:** conf-skills produce the planning artifacts (roster, coverage doc, debrief format); conf-bot runs the conference-time ops against them. The coverage doc your `coverage-map` skill produces is the same doc the bot live-fetches during the event.

## About Bondfire

bf-confkit is built and maintained by [Bondfire Inc.](https://www.bf.inc), a brand and technology studio based in Ojai, California — established 2011, partnering with noteworthy retail brands on branding, e-commerce, and photography. We built bf-confkit to plan our own team's trip to Shopify's dot dev 2026.

Find us at [bf.inc](https://www.bf.inc) · [LinkedIn](https://www.linkedin.com/company/bondfireinc) · [Instagram](https://www.instagram.com/bondfireinc/) · [X](https://x.com/bondfireinc)

## License

MIT
