import { put, get } from "@vercel/blob";
import { config } from "../concierge.config.js";

const BLOB_KEY = process.env.NOTES_BLOB_KEY ?? "concierge/notes.json";

export interface Note {
  user: string; // Slack user ID
  text: string;
  ts: string; // Slack message ts
  permalink?: string;
  date: string; // YYYY-MM-DD (event-local timezone)
}

async function load(): Promise<Note[]> {
  try {
    const res = await get(BLOB_KEY, { access: "private", useCache: false });
    if (!res) return [];
    const text = await new Response(res.stream).text();
    return JSON.parse(text) as Note[];
  } catch {
    return [];
  }
}

async function save(notes: Note[]): Promise<void> {
  await put(BLOB_KEY, JSON.stringify(notes, null, 2), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

/** Today's date (YYYY-MM-DD) in the event's local timezone. */
export function eventDate(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: config.event.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d); // en-CA gives YYYY-MM-DD
}

export async function addNote(note: Omit<Note, "date">): Promise<void> {
  const notes = await load();
  if (notes.some((n) => n.ts === note.ts)) return; // dedupe (Slack retries)
  notes.push({ ...note, date: eventDate() });
  await save(notes);
}

export async function getNotes(date: string): Promise<Note[]> {
  return (await load()).filter((n) => n.date === date);
}

/** Every note ever captured, oldest first. */
export async function getAllNotes(): Promise<Note[]> {
  return load();
}

/** Filtered retrieval: any combination of date, author (Slack ID), keyword. */
export async function findNotes(opts: {
  date?: string;
  user?: string;
  query?: string;
}): Promise<Note[]> {
  const q = opts.query?.toLowerCase();
  return (await load()).filter(
    (n) =>
      (!opts.date || n.date === opts.date) &&
      (!opts.user || n.user === opts.user.replace(/[<@>]/g, "")) &&
      (!q || n.text.toLowerCase().includes(q))
  );
}

/**
 * Compact archive stats, injected into every prompt so the agent always
 * knows notes exist and can be retrieved (rather than assuming they're lost).
 */
export async function notesSummary(): Promise<
  { count: number; dates: string[]; authors: string[] } | undefined
> {
  const all = await load();
  if (all.length === 0) return undefined;
  return {
    count: all.length,
    dates: [...new Set(all.map((n) => n.date))].sort(),
    authors: [...new Set(all.map((n) => n.user))],
  };
}

/** Deterministic, copy-paste-friendly export grouped by day then author. */
export function formatNotesForExport(notes: Note[]): string {
  const byDate = new Map<string, Note[]>();
  for (const n of notes) {
    byDate.set(n.date, [...(byDate.get(n.date) ?? []), n]);
  }
  const sections: string[] = [];
  for (const date of [...byDate.keys()].sort()) {
    const dayNotes = byDate.get(date)!;
    const byUser = new Map<string, Note[]>();
    for (const n of dayNotes) {
      byUser.set(n.user, [...(byUser.get(n.user) ?? []), n]);
    }
    const lines = [`*${date}*`];
    for (const [user, userNotes] of byUser) {
      lines.push(`_<@${user}>_`);
      for (const n of userNotes) lines.push(`• ${n.text}`);
    }
    sections.push(lines.join("\n"));
  }
  return sections.join("\n\n");
}

/** Split a long export into Slack-safe chunks, breaking on section boundaries. */
export function chunkForSlack(body: string, limit = 3500): string[] {
  const chunks: string[] = [];
  let current = "";
  for (const section of body.split("\n\n")) {
    if ((current + section).length > limit) {
      if (current.trim()) chunks.push(current.trimEnd());
      current = "";
    }
    current += section + "\n\n";
  }
  if (current.trim()) chunks.push(current.trimEnd());
  return chunks;
}
