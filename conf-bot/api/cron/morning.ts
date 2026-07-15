import { postMorningDigest, isConferenceDay } from "../../src/digest.js";
import { CHANNEL } from "../../src/slack.js";

export async function GET(req: Request): Promise<Response> {
  if (
    process.env.CRON_SECRET &&
    req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return new Response("unauthorized", { status: 401 });
  }
  if (!isConferenceDay()) {
    return new Response("skipped: not a conference day");
  }
  await postMorningDigest(CHANNEL);
  return new Response("ok");
}
