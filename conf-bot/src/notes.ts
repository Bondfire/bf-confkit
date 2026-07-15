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
