import { put, get } from "@vercel/blob";

const MEMORY_KEY = process.env.MEMORY_BLOB_KEY ?? "concierge/memory.json";
const MAX_ENTRIES = 200;

export interface MemoryEntry {
  at: string; // ISO timestamp
  about?: string; // person it concerns (name or Slack ID)
  text: string;
}

async function load(): Promise<MemoryEntry[]> {
  try {
    const res = await get(MEMORY_KEY, { access: "private", useCache: false });
    if (!res) return [];
    const text = await new Response(res.stream).text();
    return JSON.parse(text) as MemoryEntry[];
  } catch {
    return [];
  }
}

async function save(entries: MemoryEntry[]): Promise<void> {
  await put(MEMORY_KEY, JSON.stringify(entries.slice(-MAX_ENTRIES), null, 2), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

export async function remember(text: string, about?: string): Promise<void> {
  const entries = await load();
  entries.push({ at: new Date().toISOString(), about, text });
  await save(entries);
}

export async function recallAll(): Promise<MemoryEntry[]> {
  return load();
}

export function formatMemory(entries: MemoryEntry[]): string {
  return entries
    .map(
      (e) =>
        `- [${e.at.slice(0, 16).replace("T", " ")}]${e.about ? ` (${e.about})` : ""} ${e.text}`
    )
    .join("\n");
}
