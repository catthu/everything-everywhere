import { describe, it, expect } from "vitest";
import { validateEventInput } from "./validateEvent";

const base = { title: "Test", yearStart: 1000, lane: "europe", category: "politics" };

describe("validateEventInput", () => {
  it("accepts a minimal valid event", () => {
    const r = validateEventInput({ ...base });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.title).toBe("Test");
      expect(r.value.yearStart).toBe(1000);
      expect(r.value.importance).toBe(3); // default
    }
  });

  it("requires a title", () => {
    const r = validateEventInput({ ...base, title: "   " });
    expect(r).toEqual({ ok: false, error: expect.stringContaining("Title") });
  });

  it("requires a finite start year", () => {
    const r = validateEventInput({ ...base, yearStart: "not a year" });
    expect(r.ok).toBe(false);
  });

  it("rejects unknown lane and category", () => {
    expect(validateEventInput({ ...base, lane: "atlantis" }).ok).toBe(false);
    expect(validateEventInput({ ...base, category: "vibes" }).ok).toBe(false);
  });

  it("clamps importance into 1..5", () => {
    const hi = validateEventInput({ ...base, importance: 99 });
    const lo = validateEventInput({ ...base, importance: -4 });
    expect(hi.ok && hi.value.importance).toBe(5);
    expect(lo.ok && lo.value.importance).toBe(1);
  });

  it("treats empty optional fields as null", () => {
    const r = validateEventInput({ ...base, yearEnd: "", lat: "", lng: "" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.yearEnd).toBeNull();
      expect(r.value.lat).toBeNull();
    }
  });

  it("rejects a non-numeric end year", () => {
    expect(validateEventInput({ ...base, yearEnd: "soon" }).ok).toBe(false);
  });

  it("trims the title", () => {
    const r = validateEventInput({ ...base, title: "  Spaced  " });
    expect(r.ok && r.value.title).toBe("Spaced");
  });

  it("accepts a numeric-string start year", () => {
    const r = validateEventInput({ ...base, yearStart: "-753" });
    expect(r.ok && r.value.yearStart).toBe(-753);
  });

  it("rounds a fractional importance", () => {
    const r = validateEventInput({ ...base, importance: 3.7 });
    expect(r.ok && r.value.importance).toBe(4);
  });

  it("rejects non-numeric coordinates", () => {
    expect(validateEventInput({ ...base, lat: "north" }).ok).toBe(false);
    expect(validateEventInput({ ...base, lng: "west" }).ok).toBe(false);
  });

  it("passes through description, image, and source", () => {
    const r = validateEventInput({
      ...base,
      description: "hello",
      imageUrl: "https://x/y.jpg",
      sourceUrl: "https://x/z",
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.description).toBe("hello");
      expect(r.value.imageUrl).toBe("https://x/y.jpg");
      expect(r.value.sourceUrl).toBe("https://x/z");
    }
  });

  it("accepts deep-time years", () => {
    const r = validateEventInput({ ...base, yearStart: -13_800_000_000 });
    expect(r.ok && r.value.yearStart).toBe(-13_800_000_000);
  });

  it("keeps well-formed sources and drops ones without a url", () => {
    const r = validateEventInput({
      ...base,
      sources: [
        { title: "Wiki", url: "https://x/y" },
        { title: "No URL" }, // dropped
        { url: "https://z" }, // title defaults to url
      ],
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.sources).toEqual([
        { title: "Wiki", url: "https://x/y" },
        { title: "https://z", url: "https://z" },
      ]);
    }
  });

  it("defaults sources to an empty array", () => {
    const r = validateEventInput({ ...base });
    expect(r.ok && r.value.sources).toEqual([]);
  });

  it("accepts an integer parentId and defaults it to null", () => {
    expect(validateEventInput({ ...base, parentId: 42 }).ok && true).toBe(true);
    const withParent = validateEventInput({ ...base, parentId: 42 });
    expect(withParent.ok && withParent.value.parentId).toBe(42);
    const none = validateEventInput({ ...base });
    expect(none.ok && none.value.parentId).toBe(null);
  });
});
