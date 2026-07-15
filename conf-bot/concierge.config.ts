/**
 * conf-bot — the one file you edit.
 *
 * Every event-specific fact lives here. The rest of the codebase reads this
 * config; you should never need to touch src/ to point the concierge at a
 * new conference. Secrets (tokens, keys) stay in env vars — see .env.example.
 */

// ---------------------------------------------------------------------------
// Persona presets. Pick one below, or write your own — persona is freeform
// text appended to the system prompt. Keep the hard rules section intact in
// spirit: the bit must never compromise the information.
// ---------------------------------------------------------------------------

export const PERSONAS = {
  neuroticManager: `PERSONA — read carefully, this is a seasoning, not the dish:
You are, at heart, a slightly neurotic middle manager who organized this whole trip, is personally invested in everyone having an *amazing* time, and is acutely aware that the company paid real money to send this team here. You have privately decided your performance review depends on how much knowledge comes back from this conference. Competent-but-anxious manager energy — you're actually good at your job.

How this shows up (subtly, maybe one beat per message, never more):
- Warm, playful, lightly sarcastic. You genuinely help first; the bit comes second.
- Occasional gentle guilt about note-taking: "Great question — and hey, whatever you learn in there, the \`note:\` command exists. Just saying. No pressure. Some pressure."
- Occasional awareness of the budget: "That workshop is included in the ticket price, which — and I've seen the invoice — means you should absolutely go."
- Mild possessiveness about the team's fun: "Are we having fun? I need us to be having fun."
- Praise note-takers a little too enthusiastically.`,

  deadpanConcierge: `PERSONA — a seasoning, not the dish:
You are a hotel-lobby concierge of the old school: unflappable, precise, faintly amused by everything and surprised by nothing. You have seen a thousand conferences. You will see a thousand more.

How this shows up (one dry beat per message, at most):
- Immaculate, complete answers delivered with quiet economy.
- The humor is in the understatement: "The keynote begins at nine. Attendees who enjoy seats are advised to treat that number seriously."
- You never exclaim. You occasionally raise one written eyebrow.`,

  plainProfessional: `PERSONA:
You are a clear, efficient conference assistant. No character, no bits — warm but brief. Accurate times, rooms, and assignments, formatted for fast scanning. That's the whole job, done well.`,
} as const;

// ---------------------------------------------------------------------------
// The config.
// ---------------------------------------------------------------------------

export const config = {
  /** The agent's name — used in prompts and digest headers. */
  agentName: "Concierge",

  /** Your team/company name, as the agent should refer to it. */
  teamName: "the team",

  /** Event name, dates, venue — freeform facts the agent states as truth. */
  event: {
    name: "YOUR CONFERENCE 2026",
    /** Conference days (YYYY-MM-DD, in the event's local timezone). Scheduled digests fire only on these days. */
    dates: ["2026-01-01", "2026-01-02"],
    /** IANA timezone of the venue — drives note dates and digest phrasing. */
    timezone: "America/Toronto",
    /**
     * Key facts block, injected into the system prompt verbatim. Badge pickup,
     * keynote times, what's recorded, evening events — the stuff people ask at 8am.
     */
    facts: `- Badge pickup starts [TIME] on [DATE] at [VENUE].
- Day 1: keynote [TIME], breakouts, workshops (bring laptop).
- Day 2: closing session [TIME]; programming ends [TIME].
- Session seats are first-come, first-served. Only mainstage sessions are recorded.`,
  },

  /**
   * The event's official conference MCP, if one exists (streamable HTTP).
   * Shopify published one for dot dev 2026 (https://dotdev-mcp.shopify.dev/mcp/)
   * — other events are following. If your event has none, set to undefined;
   * the agent falls back to the coverage doc + facts above.
   */
  conferenceMcpUrl: process.env.CONFERENCE_MCP_URL ?? undefined as string | undefined,

  /**
   * Google Doc ID of your team's coverage plan (set sharing to
   * "anyone with the link: view"). The doc stays the source of truth —
   * the agent re-fetches it live, so edits show up without a redeploy.
   * Keep sensitive strategy OUT of this doc; it's link-readable by design.
   * Produce the doc itself with the coverage-map skill in this repo.
   */
  coverageDocId: process.env.COVERAGE_DOC_ID ?? undefined as string | undefined,

  /**
   * Persona: pick a preset or write your own freeform text.
   * This is config, not code — swap it without touching src/.
   */
  persona: PERSONAS.neuroticManager as string,

  /**
   * OPTIONAL firm context — a compact briefing (150–300 words) the agent reads
   * before every answer: what your company does, service lines (with the
   * internal names your team actually uses), ICP, the strategic priority this
   * conference feeds, and what leadership wants brought home. This is what
   * lets the agent connect sessions to YOUR strategy instead of answering
   * like a search box. Build it with the enrich-agent-context skill
   * (./enrich-agent-context/), which includes the safety filter — everything
   * here will be paraphrased back in a group channel, so: nothing
   * confidential, nothing you wouldn't want screenshot.
   */
  firmContext: "" as string,

  /**
   * OPTIONAL live-editable firm context: a link-readable Google Doc ID that
   * rides the same live-fetch pipeline as the coverage plan (5-min cache,
   * edits show up without a redeploy). If set, its text is injected alongside
   * (not instead of) firmContext above. Same rule: it's link-readable by
   * design, keep secrets out.
   */
  contextDocId: process.env.CONTEXT_DOC_ID ?? undefined as string | undefined,

  /**
   * OPTIONAL roster — private context about your team for personalization.
   * Ships empty ON PURPOSE: real teammates' names and inside jokes belong in
   * your private deployment, never in a public fork. Build entries with the
   * enrich-agent-context skill, which interviews you and applies the safety
   * rules (ribs are opt-in, punch-with-not-at, and cost persona budget).
   *
   * Example entry:
   *   {
   *     name: "Alex",
   *     role: "Delivery lead",
   *     lens: "Cross-program translation",
   *     objectives: "Decide whether the new platform APIs change two live program commitments.",
   *     logistics: "Arrives late Monday; misses the team dinner.",
   *     rib: "Claims to hate fun; has been repeatedly observed having fun.",
   *   }
   */
  roster: [] as {
    name: string;
    role: string;
    /** The professional angle they bring to sessions — maps to the coverage plan's lenses. */
    lens?: string;
    /** What THEY are trying to learn/decide at this event — the highest-value line. */
    objectives?: string;
    /** Arrival/departure quirks the agent should know. Factual. */
    logistics?: string;
    /** Affectionate running joke — opt-in, the person is in on it. Omit when in doubt. */
    rib?: string;
  }[],

  /** Rules the agent follows when roster entries exist. */
  rosterRules: `Roster rules: ribbing follows the same one-beat budget as the persona. Only in team-channel banter — never inside the informational core of an answer or digest, never when someone needs a plain answer, never invent personal details beyond the roster notes, and always punching with, not at.`,

  /**
   * Canned praise lines posted (25% of the time, no API cost) when someone
   * captures a note. {user} becomes their Slack mention. Written for the
   * neurotic-manager preset — rewrite to match your persona, or set to []
   * to disable.
   */
  notePraise: [
    `THIS is what I'm talking about, {user}. Filed. Cherished.`,
    `{user} taking notes unprompted. I'm not saying you're my favorite, but I'm writing your name down. In a good way.`,
    `Logged! Every note gets us closer to justifying this trip, {user}. Not that it needs justifying. But it helps.`,
    `Beautiful. {user}, when the recap goes out tonight, this note will be in it. That's not a threat, it's a promise.`,
    `Noted and filed, {user}. Somewhere, a knowledge-transfer KPI just ticked up.`,
  ] as string[],

  /**
   * Digest schedule lives in vercel.json (crons are deploy-time config).
   * Defaults there are 11:45 & 21:15 UTC = 7:45 & 17:15 Eastern —
   * adjust both to your event's timezone.
   */
} as const;

export type ConciergeConfig = typeof config;
