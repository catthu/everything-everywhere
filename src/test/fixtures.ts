import type { HistoryEvent, Connection } from "@/lib/taxonomy";

let nextId = 1;

export function makeEvent(over: Partial<HistoryEvent> = {}): HistoryEvent {
  return {
    id: over.id ?? nextId++,
    title: "Sample Event",
    description: "A thing that happened.",
    yearStart: 1500,
    yearEnd: null,
    lane: "europe",
    category: "politics",
    lat: null,
    lng: null,
    importance: 3,
    imageUrl: null,
    sourceUrl: null,
    polityId: null,
    sources: [],
    parentId: null,
    regions: [],
    ...over,
  };
}

export function makeConnection(over: Partial<Connection> = {}): Connection {
  return {
    id: over.id ?? nextId++,
    fromId: 1,
    toId: 2,
    kind: "cause",
    label: "led to",
    ...over,
  };
}
