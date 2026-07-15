import crypto from "node:crypto";
import { WebClient } from "@slack/web-api";

export const slack = new WebClient(process.env.SLACK_BOT_TOKEN);

/** The team channel the concierge is bound to. */
export const CHANNEL = process.env.SLACK_CHANNEL_ID ?? "";

/** Verify Slack's request signature (v0 HMAC scheme). */
export function verifySlackSignature(headers: Headers, rawBody: string): boolean {
  const secret = process.env.SLACK_SIGNING_SECRET;
  const ts = headers.get("x-slack-request-timestamp");
  const sig = headers.get("x-slack-signature");
  if (!secret || !ts || !sig) return false;

  // Reject replays older than 5 minutes
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;

  const expected =
    "v0=" +
    crypto
      .createHmac("sha256", secret)
      .update(`v0:${ts}:${rawBody}`)
      .digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function addReaction(channel: string, ts: string, name: string): Promise<void> {
  await slack.reactions.add({ channel, timestamp: ts, name }).catch(() => {});
}

export async function removeReaction(channel: string, ts: string, name: string): Promise<void> {
  await slack.reactions.remove({ channel, timestamp: ts, name }).catch(() => {});
}

// Workspace user directory (Slack ID → real name), cached per warm instance.
// Requires the users:read scope; degrades gracefully (undefined) without it,
// in which case the agent asks for identity instead of resolving it silently.
let userDirCache: { text: string; at: number } | undefined;
const USER_DIR_CACHE_MS = 60 * 60 * 1000;

export async function getUserDirectory(): Promise<string | undefined> {
  if (userDirCache && Date.now() - userDirCache.at < USER_DIR_CACHE_MS) {
    return userDirCache.text;
  }
  try {
    const res = await slack.users.list({ limit: 200 });
    const lines = (res.members ?? [])
      .filter((m) => !m.deleted && !m.is_bot && m.id !== "USLACKBOT")
      .map(
        (m) =>
          `<@${m.id}> = ${m.profile?.real_name || m.profile?.display_name || m.name}`
      );
    if (lines.length === 0) return undefined;
    userDirCache = { text: lines.join("\n"), at: Date.now() };
    return userDirCache.text;
  } catch {
    return undefined; // missing users:read scope
  }
}

/** Fetch prior messages in a thread as a plain-text transcript (for agent context). */
export async function getThreadTranscript(
  channel: string,
  threadTs: string,
  excludeTs: string
): Promise<string> {
  try {
    const res = await slack.conversations.replies({
      channel,
      ts: threadTs,
      limit: 30,
    });
    const lines = (res.messages ?? [])
      .filter((m) => m.ts !== excludeTs && m.text)
      .map((m) => `${m.bot_id ? "Agent" : `<@${m.user}>`}: ${m.text}`);
    return lines.join("\n");
  } catch {
    return "";
  }
}
