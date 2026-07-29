import { waitUntil } from "@vercel/functions";
import { runAgent } from "../../src/agent.js";
import { config } from "../../concierge.config.js";
import {
  addNote,
  getNotes,
  getAllNotes,
  formatNotesForExport,
  chunkForSlack,
  eventDate,
} from "../../src/notes.js";
import { postMorningDigest, postEveningRecap, postCheckIn } from "../../src/digest.js";
import {
  slack,
  CHANNEL,
  verifySlackSignature,
  addReaction,
  removeReaction,
  getThreadTranscript,
} from "../../src/slack.js";

interface SlackEvent {
  type: string;
  subtype?: string;
  user?: string;
  bot_id?: string;
  text?: string;
  ts: string;
  thread_ts?: string;
  channel: string;
  channel_type?: string; // "im" for DMs (Slack agent experience)
}

export async function POST(req: Request): Promise<Response> {
  const rawBody = await req.text();

  if (!verifySlackSignature(req.headers, rawBody)) {
    return new Response("invalid signature", { status: 401 });
  }

  const payload = JSON.parse(rawBody);

  // Slack app setup handshake
  if (payload.type === "url_verification") {
    return Response.json({ challenge: payload.challenge });
  }

  // Slack retries delivery if it thinks we failed — we ack fast, so a retry
  // almost certainly means duplicate work. Acknowledge and skip.
  if (req.headers.get("x-slack-retry-num")) {
    return new Response("ok");
  }

  const event = payload.event as SlackEvent | undefined;

  if (event?.type === "app_mention") {
    waitUntil(handleMention(event));
  } else if (event?.type === "message" && !event.subtype && !event.bot_id) {
    waitUntil(handleMessage(event));
  }

  // Ack within Slack's 3-second window; real work continues via waitUntil.
  return new Response("ok");
}

async function handleMention(event: SlackEvent): Promise<void> {
  const prompt = (event.text ?? "").replace(/<@[^>]+>/g, "").trim();
  if (!prompt) return;

  const threadTs = event.thread_ts ?? event.ts;
  const say = (text: string) =>
    slack.chat.postMessage({ channel: event.channel, thread_ts: threadTs, text });

  // Admin shortcuts
  if (/^digest now$/i.test(prompt)) return postMorningDigest(CHANNEL);
  if (/^recap now$/i.test(prompt)) return postEveningRecap(CHANNEL);
  if (/^check in$/i.test(prompt)) return postCheckIn(CHANNEL);
  // Deterministic full export — no model involved, so it cannot fail to find notes.
  if (/^(export notes|all notes)$/i.test(prompt)) {
    const all = await getAllNotes();
    if (all.length === 0) {
      await say("No notes captured yet.");
      return;
    }
    const chunks = chunkForSlack(formatNotesForExport(all));
    const header = `*All captured notes* (${all.length} total)\n\n`;
    for (const [i, chunk] of chunks.entries()) {
      await say(i === 0 ? header + chunk : chunk);
    }
    return;
  }
  if (/^notes today$/i.test(prompt)) {
    const notes = await getNotes(eventDate());
    await say(
      notes.length
        ? notes.map((n) => `• <@${n.user}>: ${n.text}`).join("\n")
        : "No notes captured today yet. Start a message with `note:` to add one."
    );
    return;
  }

  await addReaction(event.channel, event.ts, "hourglass_flowing_sand");
  try {
    // Serverless is stateless, so thread memory comes from the thread itself.
    const threadContext = event.thread_ts
      ? await getThreadTranscript(event.channel, event.thread_ts, event.ts)
      : undefined;

    // Always tell the agent WHO is speaking — sender identity must be
    // injected deterministically, never inferred by the model.
    const text = await runAgent(`From <@${event.user}>: ${prompt}`, { threadContext });
    await say(text || "I couldn't come up with an answer — try rephrasing?");
  } catch (err) {
    console.error("Agent error:", err);
    await say(":warning: Something went wrong — try again in a moment.");
  } finally {
    await removeReaction(event.channel, event.ts, "hourglass_flowing_sand");
  }
}

// Bot's own user ID, cached per warm lambda instance.
let botUserId: string | undefined;
async function getBotUserId(): Promise<string> {
  if (!botUserId) {
    botUserId = (await slack.auth.test()).user_id as string;
  }
  return botUserId;
}

async function handleMessage(event: SlackEvent): Promise<void> {
  if (!event.text) return;

  // DMs (Slack agent experience): every message is a direct question.
  if (event.channel_type === "im") {
    await handleDm(event);
    return;
  }

  const match =
    event.channel === CHANNEL
      ? event.text.match(/^\s*(?:note:|:memo:|📝)\s*(.+)/is)
      : null;

  // Not a note: maybe it's a reply in one of the agent's threads (no @-mention needed).
  if (!match) {
    await maybeHandleThreadReply(event);
    return;
  }

  const permalink = await slack.chat
    .getPermalink({ channel: event.channel, message_ts: event.ts })
    .then((r) => r.permalink as string)
    .catch(() => undefined);

  await addNote({
    user: event.user ?? "unknown",
    text: match[1].trim(),
    ts: event.ts,
    permalink,
  });

  await addReaction(event.channel, event.ts, "white_check_mark");

  // Occasionally, the agent cannot contain its pride. (Canned — no API cost.)
  // Praise lines live in concierge.config.ts so they can match your persona.
  const praise = config.notePraise.map((line) =>
    line.replaceAll("{user}", `<@${event.user}>`)
  );
  if (praise.length > 0 && Math.random() < 0.25) {
    await slack.chat.postMessage({
      channel: event.channel,
      thread_ts: event.ts,
      text: praise[Math.floor(Math.random() * praise.length)],
    });
  }
}

/** Answer a DM. With agent_view enabled, replies land in a Messages-tab thread. */
async function handleDm(event: SlackEvent): Promise<void> {
  await addReaction(event.channel, event.ts, "hourglass_flowing_sand");
  try {
    const threadContext = event.thread_ts
      ? await getThreadTranscript(event.channel, event.thread_ts, event.ts)
      : undefined;
    const text = await runAgent(`From <@${event.user}>: ${event.text ?? ""}`, {
      threadContext,
    });
    if (text) {
      await slack.chat.postMessage({
        channel: event.channel,
        thread_ts: event.thread_ts ?? event.ts,
        text,
      });
    }
  } catch (err) {
    console.error("DM error:", err);
  } finally {
    await removeReaction(event.channel, event.ts, "hourglass_flowing_sand");
  }
}

/**
 * Respond to un-mentioned replies inside threads the agent is part of — i.e.
 * the thread was started by (or at) the agent. Mentioned replies arrive as
 * app_mention and are handled there, so we skip them here to avoid double replies.
 */
async function maybeHandleThreadReply(event: SlackEvent): Promise<void> {
  if (!event.thread_ts || event.thread_ts === event.ts) return;

  const me = await getBotUserId().catch(() => undefined);
  if (!me || (event.text ?? "").includes(`<@${me}>`)) return; // app_mention handles it

  // Is this one of the agent's threads? Check the thread's parent message.
  const parent = await slack.conversations
    .replies({ channel: event.channel, ts: event.thread_ts, limit: 1 })
    .then((r) => r.messages?.[0])
    .catch(() => undefined);
  const agentThread =
    !!parent && (!!parent.bot_id || (parent.text ?? "").includes(`<@${me}>`));
  if (!agentThread) return;

  await addReaction(event.channel, event.ts, "hourglass_flowing_sand");
  try {
    const threadContext = await getThreadTranscript(
      event.channel,
      event.thread_ts,
      event.ts
    );
    const text = await runAgent(`From <@${event.user}>: ${event.text ?? ""}`, {
      threadContext,
    });
    if (text) {
      await slack.chat.postMessage({
        channel: event.channel,
        thread_ts: event.thread_ts,
        text,
      });
    }
  } catch (err) {
    console.error("Thread reply error:", err);
  } finally {
    await removeReaction(event.channel, event.ts, "hourglass_flowing_sand");
  }
}
