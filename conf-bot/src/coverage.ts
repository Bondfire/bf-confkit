/**
 * Live documents, pulled from link-readable Google Docs.
 *
 * The docs are link-readable, so their plain-text export needs no auth. We
 * fetch at answer time with a short cache — edits show up in answers within
 * CACHE_MS, no redeploy needed. Each doc stays the single source of truth.
 * (Corollary: keep sensitive strategy out of them — they're link-readable
 * by design. Schedule data and channel-safe context are fine.)
 *
 * Two docs ride this pipeline:
 * - the team coverage plan (config.coverageDocId)
 * - optional live firm context (config.contextDocId)
 */

import { config } from "../concierge.config.js";

const CACHE_MS = 5 * 60 * 1000;
const MAX_CHARS = 30_000; // keep prompt size sane if a doc balloons

const cache = new Map<string, { text: string; at: number }>();

async function fetchDocText(docId: string): Promise<string | undefined> {
  const cached = cache.get(docId);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.text;
  const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=txt`;
  try {
    const res = await fetch(exportUrl, { redirect: "follow" });
    if (!res.ok) return cached?.text;
    let text = await res.text();
    if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS) + "\n[...truncated]";
    cache.set(docId, { text, at: Date.now() });
    return text;
  } catch {
    return cached?.text; // stale is better than nothing
  }
}

export async function getCoveragePlan(): Promise<string | undefined> {
  if (!config.coverageDocId) return undefined;
  return fetchDocText(config.coverageDocId);
}

/** Live firm-context doc, if configured (see enrich-agent-context skill). */
export async function getLiveContext(): Promise<string | undefined> {
  if (!config.contextDocId) return undefined;
  return fetchDocText(config.contextDocId);
}
