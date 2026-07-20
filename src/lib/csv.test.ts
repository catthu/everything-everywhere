import { describe, it, expect } from "vitest";
import {
  parseCsv,
  csvToRows,
  eventsToCsv,
  csvToConnRows,
  connectionsToCsv,
  sourcesFromCell,
  CSV_TEMPLATE,
  CONNECTION_CSV_TEMPLATE,
} from "./csv";
import type { HistoryEvent, Connection } from "./taxonomy";

describe("parseCsv", () => {
  it("parses quoted fields with commas and newlines", () => {
    const text = `a,b,c
1,"hello, world","line
two"`;
    const rows = parseCsv(text);
    expect(rows[0]).toEqual(["a", "b", "c"]);
    expect(rows[1]).toEqual(["1", "hello, world", "line\ntwo"]);
  });

  it("handles escaped double quotes", () => {
    const rows = parseCsv(`x\n"she said ""hi"""`);
    expect(rows[1]).toEqual([`she said "hi"`]);
  });

  it("skips fully-blank lines", () => {
    const rows = parseCsv("a\n\n1\n\n");
    expect(rows).toEqual([["a"], ["1"]]);
  });

  it("handles CRLF line endings", () => {
    expect(parseCsv("a,b\r\n1,2\r\n")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("preserves empty quoted fields and interior whitespace", () => {
    expect(parseCsv(`a,b,c\n"", x ,""`)).toEqual([["a", "b", "c"], ["", " x ", ""]]);
  });
});

describe("event CSV", () => {
  it("keeps known columns and reports unknown ones", () => {
    const { rows, unknownHeaders } = csvToRows("title,mystery\nRome,42");
    expect(rows[0].title).toBe("Rome");
    expect(rows[0].mystery).toBeUndefined();
    expect(unknownHeaders).toContain("mystery");
  });

  it("fills missing trailing cells with empty strings", () => {
    const { rows } = csvToRows("title,description,yearStart\nRome");
    expect(rows[0].title).toBe("Rome");
    expect(rows[0].description).toBe("");
    expect(rows[0].yearStart).toBe("");
  });

  it("serializes null fields as empty cells and round-trips newlines", () => {
    const events: HistoryEvent[] = [
      { id: 9, title: "T", description: "line one\nline two", yearStart: 1, yearEnd: null, lane: "global", category: "science", lat: null, lng: null, importance: 2, imageUrl: null, sourceUrl: null, polityId: null, sources: [], parentId: null, regions: [] },
    ];
    const { rows } = csvToRows(eventsToCsv(events));
    expect(rows[0].description).toBe("line one\nline two");
    expect(rows[0].yearEnd).toBe("");
    expect(rows[0].lat).toBe("");
  });

  it("ships a parseable events template", () => {
    const { rows, unknownHeaders } = csvToRows(CSV_TEMPLATE);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(unknownHeaders).toEqual([]);
    expect(rows[0].title).toBeTruthy();
  });

  it("round-trips events through export → parse, quoting commas", () => {
    const events: HistoryEvent[] = [
      {
        id: 1,
        title: "Rome, founded",
        description: "",
        yearStart: -753,
        yearEnd: null,
        lane: "europe",
        category: "politics",
        lat: 41.9,
        lng: 12.5,
        importance: 3,
        imageUrl: null,
        sourceUrl: null,
        polityId: null,
        sources: [],
        parentId: null,
        regions: [],
      },
    ];
    const csv = eventsToCsv(events);
    const { rows } = csvToRows(csv);
    expect(rows[0].title).toBe("Rome, founded");
    expect(rows[0].yearStart).toBe("-753");
    expect(rows[0].lane).toBe("europe");
  });

  it("round-trips sources through the sources cell", () => {
    const events: HistoryEvent[] = [
      {
        id: 3, title: "X", description: "", yearStart: 1, yearEnd: null, lane: "global",
        category: "science", lat: null, lng: null, importance: 3, imageUrl: null,
        sourceUrl: null, polityId: null, parentId: null, regions: [],
        sources: [
          { title: "Wikipedia", url: "https://en.wikipedia.org/wiki/X" },
          { title: "NASA", url: "https://nasa.gov/x" },
        ],
      },
    ];
    const { rows } = csvToRows(eventsToCsv(events));
    const parsed = sourcesFromCell(rows[0].sources);
    expect(parsed).toEqual(events[0].sources);
  });
});

describe("connection CSV", () => {
  it("exports using event titles and re-parses", () => {
    const events: HistoryEvent[] = [
      { id: 1, title: "A", description: "", yearStart: 100, yearEnd: null, lane: "europe", category: "politics", lat: null, lng: null, importance: 3, imageUrl: null, sourceUrl: null, polityId: null, sources: [], parentId: null, regions: [] },
      { id: 2, title: "B", description: "", yearStart: 200, yearEnd: null, lane: "europe", category: "politics", lat: null, lng: null, importance: 3, imageUrl: null, sourceUrl: null, polityId: null, sources: [], parentId: null, regions: [] },
    ];
    const connections: Connection[] = [
      { id: 1, fromId: 1, toId: 2, kind: "cause", label: "led to" },
    ];
    const csv = connectionsToCsv(connections, events);
    const { rows } = csvToConnRows(csv);
    expect(rows[0].fromTitle).toBe("A");
    expect(rows[0].toTitle).toBe("B");
    expect(rows[0].kind).toBe("cause");
    expect(rows[0].label).toBe("led to");
  });

  it("skips connections whose endpoints are missing", () => {
    const events: HistoryEvent[] = [
      { id: 1, title: "A", description: "", yearStart: 100, yearEnd: null, lane: "europe", category: "politics", lat: null, lng: null, importance: 3, imageUrl: null, sourceUrl: null, polityId: null, sources: [], parentId: null, regions: [] },
    ];
    const connections: Connection[] = [{ id: 1, fromId: 1, toId: 999, kind: "cause", label: "" }];
    const csv = connectionsToCsv(connections, events);
    expect(csvToConnRows(csv).rows).toHaveLength(0);
  });

  it("reports unknown headers on connection CSVs", () => {
    const { rows, unknownHeaders } = csvToConnRows("fromTitle,toTitle,weight\nA,B,5");
    expect(rows[0].fromTitle).toBe("A");
    expect(rows[0].weight).toBeUndefined();
    expect(unknownHeaders).toContain("weight");
  });

  it("ships a parseable connections template", () => {
    const { rows } = csvToConnRows(CONNECTION_CSV_TEMPLATE);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows[0].fromTitle).toBeTruthy();
    expect(rows[0].toTitle).toBeTruthy();
  });
});
