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
