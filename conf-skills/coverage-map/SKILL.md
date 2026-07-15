---
name: coverage-map
description: Turn a published conference agenda into a coverage plan — every session gets an owner, a backup, and a question, or a deliberate skip. Use this the moment a conference schedule drops, e.g. "the agenda for X just dropped," "help me plan session coverage," "how should we split up the sessions," "two of these talks overlap," or any time a team with a locked roster needs to decide who attends what. Ends with a coverage doc shipped to the team as a draft with a response deadline.
---

# Coverage Map

Phase 2 of ConfKit. Read `../../conf-playbook/framework.md` first if you haven't — this skill executes Steps 6–10 and leans on principles 6–12.

The core discipline: **lenses, not attendance.** Nobody "attends sessions." Everyone holds a question, all conference.

Prerequisite: a locked roster. If the roster isn't settled, route to the `attendance-strategy` skill first and complete Phase 1 before beginning Phase 2.

## Workflow

### Step 6 — Assign lenses

Give each attendee a defined perspective they absorb everything through. Derive lenses from the outcomes doc (if one exists from `attendance-strategy`, read it; if not, ask what the trip is for).

- Lenses are conference-shaped: a commerce-platform conference wants architecture / implementation / delivery / program R&D / design / cross-program translation / GTM; a design-tool conference wants a different set.
- One lens per person. Two people can hold adjacent lenses; they cannot share one.
- Write them as questions where possible: "What's becoming possible that changes how we scope builds?" beats "technology."

Record in `lens-assignment-template.md`.

### Step 7 — Map lenses onto the schedule

Get the published agenda (ask the user for a link or paste; if the event publishes a conference MCP or structured schedule, fetch it). Identify priority sessions — the ones that touch any lens — then assign each:

- **Primary** — one person accountable for absorbing and bringing home
- **Secondary / if free** — backup if the primary is double-booked
- **Open prompt** — the specific question the primary carries in

The open prompt is the load-bearing element. "Attend the checkout extensibility talk" produces a summary; "find out whether the new APIs kill our middleware workaround" produces an answer.

### Step 8 — Flag slot conflicts

Where two priority sessions overlap, name the trade-off in the doc: which lens wins the slot and why, and what the secondary owes the primary afterward. Resolve every conflict in the doc: a conflict settled in the plan costs minutes; one discovered in the hallway costs coverage.

### Step 9 — Mark must-covers

Sessions that map to a strategic pivot the business is actively making get flagged (🎯) and treated differently:

- Coverage is non-negotiable
- Secondary is pre-assigned by name, not "whoever's free"
- The open prompt gets extra care — this is the question the trip exists to answer

### Step 10 — Ship as a draft

Assemble the full doc from `coverage-doc-template.md` and frame it explicitly:

- "DRAFT for team input" at the top
- Open questions section — genuinely open ones, not rhetorical
- Response deadline, with silence = agreement stated plainly
- A fallback live sync scheduled in case async input stalls

Follow up with anyone who hasn't responded a few days before the deadline. Ship the locked version before travel.

## Working with conflicts

Use `slot-conflict-worksheet.md` when a conflict is genuinely contested. The worksheet forces the resolution into writing: what each session offers which lens, who wins, what the loser gets instead (recording, hallway follow-up, secondary's notes).

## Style notes

- The coverage doc is a team artifact, not a command. Keep the draft framing sincere — incorporate pushback visibly.
- Deliberate skips are decisions, not omissions. List them with a one-word reason ("vendor pitch," "covered by docs," "no lens").
- If the same person is primary on everything, revisit the lens assignments or the roster balance — raise it with the user.
