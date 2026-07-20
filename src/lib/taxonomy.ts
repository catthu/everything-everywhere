// Shared vocabulary for lanes (rows) and categories (colors/filters).

export type LaneKey =
  | "cosmos"
  | "earth"
  | "africa"
  | "europe"
  | "westasia"
  | "southasia"
  | "eastasia"
  | "seasia"
  | "americas"
  | "global";

export interface Lane {
  key: LaneKey;
  label: string;
  blurb: string;
}

// Order here is the vertical order of swimlanes, top to bottom.
export const LANES: Lane[] = [
  { key: "cosmos", label: "Cosmos", blurb: "Universe, galaxies, the Solar System" },
  { key: "earth", label: "Earth & Life", blurb: "Geology, evolution, deep biology" },
  { key: "africa", label: "Africa", blurb: "Sub-Saharan & North Africa" },
  { key: "europe", label: "Europe", blurb: "Europe & the Mediterranean" },
  { key: "westasia", label: "West Asia", blurb: "Middle East, Anatolia, Persia" },
  { key: "southasia", label: "South Asia", blurb: "Indian subcontinent" },
  { key: "eastasia", label: "East Asia", blurb: "China, Korea, Japan" },
  { key: "seasia", label: "SE Asia & Oceania", blurb: "Southeast Asia, Pacific, Australia" },
  { key: "americas", label: "Americas", blurb: "North, Meso- & South America" },
  { key: "global", label: "Global", blurb: "Worldwide & cross-regional" },
];

export const LANE_MAP: Record<LaneKey, Lane> = Object.fromEntries(
  LANES.map((l) => [l.key, l]),
) as Record<LaneKey, Lane>;

export type CategoryKey =
  | "cosmic"
  | "nature"
  | "biology"
  | "politics"
  | "war"
  | "science"
  | "culture"
  | "religion"
  | "economy"
  | "exploration";

export interface Category {
  key: CategoryKey;
  label: string;
  color: string; // base hue for dots/pills
}

export const CATEGORIES: Category[] = [
  { key: "cosmic", label: "Cosmic", color: "#a78bfa" },
  { key: "nature", label: "Nature & Earth", color: "#38bdf8" },
  { key: "biology", label: "Life & Evolution", color: "#34d399" },
  { key: "politics", label: "Politics & Empire", color: "#f59e0b" },
  { key: "war", label: "War & Conflict", color: "#ef4444" },
  { key: "science", label: "Science & Tech", color: "#22d3ee" },
  { key: "culture", label: "Culture & Art", color: "#f472b6" },
  { key: "religion", label: "Religion & Thought", color: "#c4b5fd" },
  { key: "economy", label: "Economy & Trade", color: "#eab308" },
  { key: "exploration", label: "Exploration", color: "#2dd4bf" },
];

export const CATEGORY_MAP: Record<CategoryKey, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.key, c]),
) as Record<CategoryKey, Category>;

export type ConnectionKind = "influence" | "cause" | "migration" | "evolution";

export interface Connection {
  id: number;
  fromId: number;
  toId: number;
  kind: ConnectionKind;
  label: string;
}

export const CONNECTION_KINDS: { key: ConnectionKind; label: string; color: string }[] = [
  { key: "cause", label: "Cause → Effect", color: "#f59e0b" },
  { key: "influence", label: "Influence", color: "#38bdf8" },
  { key: "migration", label: "Migration", color: "#2dd4bf" },
  { key: "evolution", label: "Descent / Evolution", color: "#34d399" },
];

export const CONNECTION_KIND_MAP = Object.fromEntries(
  CONNECTION_KINDS.map((k) => [k.key, k]),
) as Record<ConnectionKind, { key: ConnectionKind; label: string; color: string }>;

export interface Polity {
  id: number;
  name: string;
  lane: LaneKey;
  startYear: number;
  endYear: number | null; // null = still exists
  parentId: number | null;
  successorId: number | null;
}

export interface Source {
  title: string;
  url: string;
}

export interface Story {
  id: number;
  title: string;
  description: string;
  color: string;
  eventIds: number[]; // in chronological (story) order
}

// Distinct colors cycled for stories that don't specify one.
export const STORY_COLORS = [
  "#f59e0b",
  "#38bdf8",
  "#f472b6",
  "#34d399",
  "#a78bfa",
  "#fb923c",
];

export interface HistoryEvent {
  id: number;
  title: string;
  description: string;
  yearStart: number;
  yearEnd: number | null;
  lane: LaneKey;
  category: CategoryKey;
  lat: number | null;
  lng: number | null;
  importance: number;
  imageUrl: string | null;
  sourceUrl: string | null;
  polityId: number | null;
  sources: Source[];
  parentId: number | null; // composite parent (semantic zoom)
  regions: LaneKey[]; // lanes a multi-region (usually "global") event touched
}
