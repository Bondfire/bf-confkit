# Example: configuring conf-bot for Shopify dot dev 2026

This is the event block behind "Dot," the conf-bot deployment Bondfire ran for
dot dev 2026. It works because Shopify published an **official conference MCP
for attendees** — a live, authoritative schedule feed the agent queries instead
of a pasted agenda.

```ts
// concierge.config.ts (event-specific excerpt)
event: {
  name: "Shopify dot dev 2026",
  dates: ["2026-07-21", "2026-07-22"],
  timezone: "America/Toronto",
  facts: `- Badge pickup starts 7:30 AM on July 21 at the Automotive Building (105 Princes' Blvd, Toronto).
- Day 1 (Jul 21): keynote 9–10 AM, breakouts, workshops (bring laptop), product booths, happy hour.
- Day 2 (Jul 22): fireside 9–10 AM, Build Awards, breakouts; programming ends 5 PM, then Block Party 5–10 PM.
- Session seats are first-come, first-served. Only mainstage sessions are recorded.`,
},

conferenceMcpUrl: "https://dotdev-mcp.shopify.dev/mcp/", // official, public, no auth
```

With the MCP configured, "what's after the keynote?", "where's the Functions
deep dive?", and "who's speaking on checkout extensibility?" are answered from
the event's own data — the agent never guesses. The team's coverage plan
(produced with the `coverage-map` skill in this kit) layers assignments on top,
and the roster and firm context (built with the `enrich-agent-context` skill)
connect both to what the team came to learn.

If your event publishes a conference MCP, drop its URL in the config. If it
doesn't yet, the agent runs on the facts block and coverage doc alone — and the
existence of `dotdev-mcp.shopify.dev` is a useful precedent to point your
event's organizers at.
