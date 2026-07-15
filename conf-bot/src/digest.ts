import { runAgent } from "./agent.js";
import { config } from "../concierge.config.js";
import { getNotes, eventDate } from "./notes.js";
import { slack } from "./slack.js";

// Scheduled digests/recaps only fire on conference days; manual commands
// (`digest now`, `recap now`) work any day for testing.
export function isConferenceDay(): boolean {
  return (config.event.dates as readonly string[]).includes(eventDate());
}

export async function postMorningDigest(channel: string): Promise<void> {
  const today = eventDate();
  const text = await runAgent(
    `Create a morning digest for the team for ${today}. ${
      config.conferenceMcpUrl
        ? "Use the conference MCP tools to pull today's schedule, and cross-reference the team coverage plan if provided."
        : "Build it from the team coverage plan and the key event facts."
    } Include: the mainstage session, then each person's assigned sessions for today from the coverage plan (name → sessions with times/rooms, compact), any unresolved slot conflicts for today, and one practical tip. Keep it tight — this is a Slack post. Stay in persona, one light beat at most; encourage people to use the \`note:\` command in sessions today (especially on their open prompts from the plan), then let the schedule shine.`
  );
  if (text) {
    await slack.chat.postMessage({
      channel,
      text: `:sunrise: *${config.event.name} morning digest — ${today}*\n\n${text}`,
    });
  }
}

export async function postCheckIn(channel: string): Promise<void> {
  const text = await runAgent(
    `Post a check-in roll call for the team channel. Cross-reference the team against your memory: who has confirmed reading the coverage plan? Who has finalized/reviewed their session assignments? Who hasn't responded to a previous check-in? Address people by name (use <@ID> mentions only where memory gives you their Slack ID). Ask anyone unconfirmed to reply in this thread — you'll log their reply. Keep it short and warm, in persona. Never shame anyone; any pressure is always visibly a joke.`
  );
  if (text) {
    await slack.chat.postMessage({
      channel,
      text: `:clipboard: *${config.agentName}'s check-in*\n\n${text}`,
    });
  }
}

export async function postEveningRecap(channel: string): Promise<void> {
  const today = eventDate();
  const notes = await getNotes(today);

  if (notes.length === 0) {
    const nudge = await runAgent(
      `The team captured zero notes today (${today}). Write a very short Slack post (2–3 sentences) nudging them, in persona, to start a message with \`note:\` tomorrow so you can capture and recap their learnings. Keep any guilt visibly a joke.`
    );
    await slack.chat.postMessage({
      channel,
      text: `:notebook: ${nudge || "Zero notes today. Start a message with `note:` tomorrow and I'll do the remembering for you."}`,
    });
    return;
  }

  const noteList = notes
    .map((n) => `- <@${n.user}>: ${n.text}${n.permalink ? ` (${n.permalink})` : ""}`)
    .join("\n");

  const text = await runAgent(
    `Summarize the team's conference notes from today (${today}) into an evening recap for Slack. Group related notes by theme, keep attribution (the <@USERID> mentions), and end with any follow-ups or action items the notes imply. Stay in persona — you're pleased people took notes, and it can show, one or two light beats woven in — but the substance of the recap stays sharp and useful. Praise contributors by their <@USERID> mention. Notes:\n\n${noteList}`
  );
  if (text) {
    await slack.chat.postMessage({
      channel,
      text: `:notebook: *Team notes recap — ${today}*\n\n${text}`,
    });
  }
}
