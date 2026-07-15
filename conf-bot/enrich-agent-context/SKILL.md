---
name: enrich-agent-context
description: Build the firm-context and attendee-roster config for a confkit conference agent (conf-bot). Use when a user wants their agent to understand their company, why they're attending the conference, and who's going — beyond schedule Q&A. Triggers include "add our company context", "make the agent know our team", "set up the roster", "personalize the agent for our firm", or any request to enrich a confkit agent with organizational knowledge.
---

# Enrich a confkit agent with firm + attendee context

A conference agent that only knows the schedule is a search box. One that knows why this company is attending can connect every session to the firm's actual strategy — that's the difference users feel. This skill produces the two config blocks that create that effect: `firmContext` and `roster`.

## What you're producing

Two blocks for the user's `concierge.config.ts`:

```ts
firmContext: `...`,   // one compact briefing: who the company is, why they're here
roster: [             // one entry per attendee
  {
    name: "…",
    role: "…",
    lens: "…",          // the professional angle they bring to sessions
    objectives: "…",    // what THEY are trying to learn/decide at this event
    logistics: "…",     // optional: arrival/departure quirks the agent should know
    rib: "…",           // optional: an affectionate running joke (see safety rules)
  },
]
```

## Step 1 — Gather the raw material

Ask the user for (or extract from their connected knowledge sources, if available):

Firm level:

1. What the company does, in their own words (positioning, not the website boilerplate)
2. Service lines / programs / products, with the internal names the team actually uses
3. Ideal customer profile and current flagship clients relevant to the conference domain
4. Current strategic priorities or pivots — especially any this conference directly feeds
5. Tech stack and platform relationships relevant to the event
6. What "a successful conference" means to leadership (deals? capabilities? hires? intel?)

Per attendee:

1. Name, role, and what they own internally
2. The lens they bring (architecture, delivery, design, BD…) — this maps to session tracks and to the coverage plan's lens assignments (if the team ran the `coverage-map` skill, reuse those lenses verbatim)
3. What they specifically hope to learn or decide at this event
4. Relevant history (past clients, domain expertise) that shapes how they hear a session
5. Travel logistics the agent should know (late arrival, early departure, missed events)

## Step 2 — Apply the safety filter (non-negotiable)

Everything in these blocks lands in an LLM prompt and will be paraphrased back in a group channel. Before writing anything:

- **No confidential business data**: no revenue, margins, client contract terms, unreleased plans the whole channel shouldn't see, or anything under NDA. Test: "fine if this appeared verbatim in a screenshot."
- **No sensitive personal data**: no health, family details beyond bare logistics, compensation, performance issues, visa/immigration status, or anything about taxes/legal structures — even jokingly.
- **Ribs are opt-in and punch-with, not at.** Only include a `rib` if the user confirms the team has that kind of culture AND the joke is one the person themselves is in on. Frame ribs so the humor lands on the agent's absurd overinvestment, not on the person's actual life choices. When in doubt, leave `rib` empty — the agent is funny enough without ammunition.
- **Logistics stay factual** ("leaves Wed 5pm"), and any humor about them follows the rib rules.

## Step 3 — Write the blocks

**firmContext** (target 150–300 words): a briefing the agent reads before every answer. Structure: what the firm does → programs/service lines with internal names → ICP → the strategic priority this conference feeds → what leadership wants brought home. Write it dense and factual; the agent quotes concepts from it, so internal vocabulary matters ("Factory program", not "one of their offerings").

**roster** (target 30–80 words per person): each entry should let the agent (a) route session questions through that person's lens, (b) connect their notes to their objectives, (c) handle their logistics. The `objectives` field is the highest-value line — it's what turns "nice note" into "this answers the question you brought here."

## Step 4 — Validate with the user

Show the drafted blocks and ask:

1. "Anything here you wouldn't want paraphrased in the team channel?"
2. "Are the ribs actually funny to the people they're about?" (If hesitation: cut them.)
3. "Do the objectives match what each person would say they're there for?"

Then insert into `concierge.config.ts` and remind the user: config changes require a redeploy. If they want live-editable firm context, point the config's `contextDocId` at a link-readable Google Doc instead — it rides the same live-fetch pipeline as the coverage plan (5-min cache, no redeploy), with the same rule: it's link-readable by design, keep secrets out.

## Anti-patterns

- Dumping the company's whole About page into firmContext (the agent needs strategy, not marketing)
- Roster entries that are just job titles (the lens and objectives do the work)
- Including every fun fact the user offers (each rib costs one beat of the persona budget; two good ones beat six mediocre ones)
- Treating this as one-and-done (offer to re-run the skill when strategy or attendees change)
