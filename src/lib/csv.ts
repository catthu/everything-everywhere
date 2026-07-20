import type { HistoryEvent, Connection, Source } from "./taxonomy";

// Columns used for both export and import (import ignores id).
export const CSV_COLUMNS = [
  "title",
  "description",
  "yearStart",
  "yearEnd",
  "lane",
  "category",
  "lat",
  "lng",
  "importance",
  "imageUrl",
  "sourceUrl",
  "sources",
  "parentTitle",
] as const;

// sources cell format: `Title|https://url ; Title2|https://url2`
export function sourcesToCell(sources: Source[]): string {
  return sources.map((s) => `${s.title}|${s.url}`).join(" ; ");
}
export function sourcesFromCell(cell: string): Source[] {
  if (!cell?.trim()) return [];
  return cell
    .split(";")
    .map((part) => {
      const [rawTitle, ...rest] = part.split("|");
      const url = rest.join("|").trim() || rawTitle.trim();
      const title = rest.length ? rawTitle.trim() : "";
      return { title: title || url, url };
    })
    .filter((s) => s.url !== "");
}

function escapeCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function eventsToCsv(events: HistoryEvent[]): string {
  const titleById = new Map(events.map((e) => [e.id, e.title]));
  const header = CSV_COLUMNS.join(",");
  const rows = events.map((e) =>
    CSV_COLUMNS.map((c) => {
      if (c === "sources") return escapeCell(sourcesToCell(e.sources));
      if (c === "parentTitle")
        return escapeCell(e.parentId != null ? (titleById.get(e.parentId) ?? "") : "");
      return escapeCell((e as unknown as Record<string, unknown>)[c]);
    }).join(","),
  );
  return [header, ...rows].join("\n");
}

export const CSV_TEMPLATE = `${CSV_COLUMNS.join(",")}
Founding of Rome,Legendary founding of the city,-753,,europe,politics,41.9,12.5,3,,
Roman Republic,,-509,-27,europe,politics,41.9,12.5,4,,https://en.wikipedia.org/wiki/Roman_Republic`;

// ── Connections CSV (events referenced by title) ──────────────
export const CONNECTION_CSV_COLUMNS = ["fromTitle", "toTitle", "kind", "label"] as const;

export function connectionsToCsv(
  connections: Connection[],
  events: HistoryEvent[],
): string {
  const titleById = new Map(events.map((e) => [e.id, e.title]));
  const header = CONNECTION_CSV_COLUMNS.join(",");
  const rows = connections
    .map((c) => {
      const from = titleById.get(c.fromId);
      const to = titleById.get(c.toId);
      if (from == null || to == null) return null;
      return [from, to, c.kind, c.label].map(escapeCell).join(",");
    })
    .filter((r): r is string => r !== null);
  return [header, ...rows].join("\n");
}

export const CONNECTION_CSV_TEMPLATE = `${CONNECTION_CSV_COLUMNS.join(",")}
Gutenberg's Printing Press,Protestant Reformation,cause,cheap print spreads Luther's ideas
Fall of Constantinople,Columbus Reaches America,cause,blocked land routes push Europe to sea`;

export interface ParsedConnCsv {
  rows: Record<string, string>[];
  unknownHeaders: string[];
}

export function csvToConnRows(text: string): ParsedConnCsv {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], unknownHeaders: [] };
  const headers = table[0].map((h) => h.trim());
  const known = new Set<string>(CONNECTION_CSV_COLUMNS);
  const unknownHeaders = headers.filter((h) => !known.has(h));
  const rows = table.slice(1).map((cells) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      if (known.has(h)) obj[h] = (cells[i] ?? "").trim();
    });
    return obj;
  });
  return { rows, unknownHeaders };
}

/** Minimal RFC-4180-ish CSV parser: handles quoted fields, commas, newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const s = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export interface ParsedCsv {
  rows: Record<string, string>[];
  headers: string[];
  unknownHeaders: string[];
}

/** Parse CSV text into row objects keyed by known column names. */
export function csvToRows(text: string): ParsedCsv {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], headers: [], unknownHeaders: [] };
  const headers = table[0].map((h) => h.trim());
  const known = new Set<string>(CSV_COLUMNS);
  const unknownHeaders = headers.filter((h) => !known.has(h));
  const rows = table.slice(1).map((cells) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      if (known.has(h)) obj[h] = (cells[i] ?? "").trim();
    });
    return obj;
  });
  return { rows, headers, unknownHeaders };
}
