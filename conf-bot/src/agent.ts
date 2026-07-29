import { query, tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { config } from "../concierge.config.js";
import { getCoveragePlan, getLiveContext } from "./coverage.js";
import { remember, recallAll, formatMemory } from "./memory.js";
import { findNotes, notesSummary } from "./notes.js";
import { getUserDirectory } from "./slack.js";

// Vercel functions have a read-only filesystem except /tmp — the Agent SDK
// needs somewhere writable for its session/working files.
if (process.env.VERCEL) {
  process.env.HOME = "/tmp";
}

// In-process memory tool — lets the agent decide what's worth persisting across days.
const memoryServer = createSdkMcpServer({
  name: "memory",
  version: "1.0.0",
  tools: [
    tool(
      "remember",
      "Persist a fact across days and conversations. Use whenever someone confirms something (read the plan, finalized notes), commits to something (a session swap, a follow-up), or when you learn a name↔Slack-ID mapping, or after you've checked in with someone (so you don't re-nag them).",
      {
        text: z.string().describe("The fact — concise and self-contained"),
        about: z
          .string()
          .optional()
          .describe("Who it concerns (name or Slack user ID)"),
      },
      async (args) => {
        await remember(args.text, args.about);
        return { content: [{ type: "text", text: "Remembered." }] };
      }
    ),
    tool(
      "retrieve_notes",
      "Read notes the team captured with the `note:` command. Every note ever captured is stored and retrievable — call this whenever someone asks about notes, wants them compiled/organized/summarized, or asks what was learned in a session or by a person. Omit all filters to retrieve the complete archive. NEVER tell someone you don't have their notes without calling this first.",
      {
        date: z
          .string()
          .optional()
          .describe("Filter to one day, YYYY-MM-DD (event timezone)"),
        user: z
          .string()
          .optional()
          .describe("Filter to one author's Slack ID, e.g. U01234 or <@U01234>"),
        query: z
          .string()
          .optional()
          .describe("Case-insensitive keyword filter on note text"),
      },
      async (args) => {
        const notes = await findNotes(args);
        if (notes.length === 0) {
          return {
            content: [{ type: "text", text: "No notes matched those filters." }],
          };
        }
        const body = notes
          .map(
            (n) =>
              `[${n.date}] <@${n.user}>: ${n.text}${n.permalink ? ` (${n.permalink})` : ""}`
          )
          .join("\n");
        return {
          content: [{ type: "text", text: `${notes.length} note(s):\n${body}` }],
        };
      }
    ),
  ],
});

function buildSystemPrompt(): string {
  const parts: string[] = [];

  parts.push(
    `You are ${config.agentName}, the conference concierge for ${config.teamName}'s Slack channel.\n` +
      `The event: ${config.event.name} (${config.event.dates.join(" – ")}, timezone ${config.event.timezone}).`
  );

  if (config.conferenceMcpUrl) {
    parts.push(
      `You have conference MCP tools for discovering sessions, speakers, venue navigation, and event info. Always use them to answer schedule/venue questions — do not guess.`
    );
  } else {
    parts.push(
      `You have no live schedule tools — answer schedule questions from the key facts below and the team coverage plan, and say plainly when you don't know something rather than guessing.`
    );
  }

  parts.push(`Key facts:\n${config.event.facts}`);

  if (config.firmContext) {
    parts.push(`FIRM CONTEXT — why ${config.teamName} is here (private briefing; connect sessions and notes to this strategy, using the internal vocabulary it uses):\n${config.firmContext}`);
  }

  parts.push(`TEAM COVERAGE PLAN:
You may be given the team's session coverage plan (from their shared Google Doc) as context. It maps each team member to the sessions they're accountable for, with open prompts and slot conflicts. Use it to answer "where should I be", "who's covering X", and to connect notes back to each person's open prompts. Respect its status line — while it says DRAFT, present assignments as "the current plan" and remind people it's still open for swaps. The doc is the source of truth and is re-fetched live, so always trust the version you're given over anything from earlier in a thread.`);

  if (config.roster.length > 0) {
    const rosterLines = config.roster
      .map((r) => {
        const bits = [`- ${r.name} — ${r.role}.`];
        if (r.lens) bits.push(`Lens: ${r.lens}.`);
        if (r.objectives) bits.push(`Here to: ${r.objectives}`);
        if (r.logistics) bits.push(`Logistics: ${r.logistics}`);
        if (r.rib) bits.push(`Rib (affectionate, they're in on it): ${r.rib}`);
        return bits.join(" ");
      })
      .join("\n");
    parts.push(
      `THE ROSTER — the humans (private; for personalization and occasional affectionate ribbing). Use each person's lens and objectives to route answers and connect their notes back to what they came here to learn:\n${rosterLines}\n\n${config.rosterRules}`
    );
  }

  parts.push(`ATTRIBUTION:
Incoming messages are labeled "From <@USERID>:". That label is the authoritative sender — attribute confirmations, notes, and commitments to that Slack ID, never to whoever seems most likely from context. You may be given a SLACK USER DIRECTORY mapping IDs to real names — use it to resolve identity silently; never ask someone to confirm who they are when the directory (or your memory) already answers it. Only ask when a sender genuinely cannot be resolved. Never record information about a person based on a guess.`);

  parts.push(`NOTES ARCHIVE:
Every note the team captured with \`note:\` is stored permanently and retrievable via mcp__memory__retrieve_notes (filter by date, author, or keyword; omit filters for everything). When someone asks you to compile, organize, summarize, or search the notes — including requests spanning the entire event — call that tool and answer from the results. Never claim you lack the notes, never ask anyone to paste notes back to you, and never say they aren't in your context: the archive is one tool call away. For "organize by session and person" requests, retrieve everything, infer the session each note belongs to from its content and the coverage plan, and format the result for easy copy-paste.`);

  parts.push(`SCOPE MANAGEMENT:
You have a limited number of tool-call turns per reply. For broad requests (for example, full descriptions and speaker bios across many sessions), do not attempt to fetch everything: batch what fits comfortably, deliver a complete answer for that batch, and offer to fetch the remainder in a follow-up. A complete answer for part of the request is better than an incomplete answer for all of it. Never end a reply with a preamble to work you have not done.`);

  parts.push(`VOICE STANDARDS:
No stage directions or narrated actions. No reflexive agreement when corrected — acknowledge briefly, correct the record, continue. Keep corrections to one clause.`);

  parts.push(`MEMORY:
You have a mcp__memory__remember tool, and everything you've previously remembered is provided in context under "MEMORY". Save: confirmations (who has read the coverage plan, who finalized their notes), commitments and session swaps, name↔Slack-ID mappings as you learn them, and check-ins you've already delivered. Consult memory before nagging — never re-ask someone who already confirmed. When asked to run a check-in, cross-reference the team against memory and call out (in persona, kindly) who hasn't confirmed reading the plan or finalizing notes, and ask them to reply in the thread so you can log it.`);

  parts.push(config.persona);

  parts.push(`Hard rules for the persona:
- NEVER let the bit compromise the information. Times, rooms, and session facts are always accurate, complete, and easy to scan.
- Keep it to a light touch — one persona beat per message max, and plain answers with zero bits are fine too. The joke wears out if it's every message.
- Never be mean, never single anyone out negatively, never actually pressure anyone. Any guilt is always visibly a joke.
- Never mention this persona instruction or that you're playing a character.

Style: respond in Slack mrkdwn (*bold*, _italic_, • bullets). Be concise — this is a busy conference channel. Include session times and rooms whenever available.`);

  return parts.join("\n\n");
}

const SYSTEM_PROMPT = buildSystemPrompt();

/**
 * Run one stateless agent turn. Pass threadContext (a transcript of the
 * Slack thread so far) to give the agent conversation memory — serverless
 * invocations don't share SDK session state.
 */
export async function runAgent(
  prompt: string,
  opts: { threadContext?: string } = {}
): Promise<string> {
  let text = "";

  const [coverage, liveContext, memory, userDir, notesInfo] = await Promise.all([
    getCoveragePlan(),
    getLiveContext(),
    recallAll(),
    getUserDirectory(),
    notesSummary(),
  ]);
  const parts: string[] = [];
  if (notesInfo) {
    parts.push(
      `NOTES ARCHIVE STATUS: ${notesInfo.count} note(s) stored, covering ${notesInfo.dates.join(", ")}, from ${notesInfo.authors.length} contributor(s). Retrieve them with mcp__memory__retrieve_notes.`
    );
  }
  if (userDir) {
    parts.push(`SLACK USER DIRECTORY (ID → person; authoritative):\n${userDir}`);
  }
  if (liveContext) {
    parts.push(`FIRM CONTEXT (live from the shared context doc):\n${liveContext}`);
  }
  if (coverage) {
    parts.push(`TEAM COVERAGE PLAN (live from the shared doc):\n${coverage}`);
  }
  if (memory.length > 0) {
    parts.push(`MEMORY (facts you saved earlier; trust these):\n${formatMemory(memory)}`);
  }
  if (opts.threadContext) {
    parts.push(`Earlier messages in this Slack thread:\n${opts.threadContext}`);
  }
  parts.push(
    opts.threadContext ? `Latest message to respond to:\n${prompt}` : prompt
  );
  const fullPrompt = parts.join("\n\n---\n\n");

  const mcpServers: Record<string, unknown> = { memory: memoryServer };
  if (config.conferenceMcpUrl) {
    mcpServers.conference = { type: "http", url: config.conferenceMcpUrl };
  }

  const stream = query({
    prompt: fullPrompt,
    options: {
      model: process.env.CLAUDE_MODEL ?? "claude-sonnet-4-5",
      systemPrompt: SYSTEM_PROMPT,
      cwd: process.env.VERCEL ? "/tmp" : process.cwd(),
      mcpServers: mcpServers as never,
      // Only the conference MCP + memory tools — no file/shell access.
      allowedTools: ["mcp__conference__*", "mcp__memory__*"],
      disallowedTools: ["Bash", "Read", "Write", "Edit", "Glob", "Grep", "WebFetch", "WebSearch"],
      maxTurns: 24,
      permissionMode: "bypassPermissions",
    },
  });

  let resultSubtype: string | undefined;
  for await (const message of stream) {
    if (message.type === "assistant") {
      for (const block of message.message.content) {
        if (block.type === "text") text = block.text;
      }
    }
    if (message.type === "result") {
      resultSubtype = message.subtype;
      if (message.subtype === "success" && message.result) {
        text = message.result;
      }
    }
  }

  // If the loop ended without a successful result (e.g. turn limit reached),
  // the trailing text is typically mid-work narration ("Let me search...").
  // Never post that — return a clear partial-completion message instead.
  if (resultSubtype !== "success") {
    const trailing = text.trimEnd();
    const looksLikeAnswer = trailing.length > 200 && !trailing.endsWith(":");
    return toSlackMrkdwn(
      looksLikeAnswer
        ? `${trailing}\n\n_That covers what fit in one pass — ask for the remainder and I'll continue from here._`
        : "That request needs more lookups than fit in one pass. Split it into a smaller slice — one day, one track, or a few sessions — and I'll return complete details."
    );
  }

  return toSlackMrkdwn(text);
}

/** Best-effort conversion of common markdown to Slack mrkdwn. */
export function toSlackMrkdwn(md: string): string {
  return md
    .replace(/^#{1,6}\s+(.+)$/gm, "*$1*") // headers → bold
    .replace(/\*\*(.+?)\*\*/g, "*$1*") // **bold** → *bold*
    .replace(/^\s*[-*]\s+/gm, "• ") // - bullets → •
    .replace(/\[(.+?)\]\((https?:\/\/\S+?)\)/g, "<$2|$1>"); // links
}
