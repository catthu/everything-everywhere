import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddEventModal from "./AddEventModal";
import { makeEvent } from "@/test/fixtures";

function mockFetch(impl: (url: string, init?: RequestInit) => unknown) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const body = impl(url, init);
    return { ok: true, json: async () => body } as Response;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

beforeEach(() => vi.restoreAllMocks());
afterEach(() => vi.unstubAllGlobals());

describe("AddEventModal — create", () => {
  it("shows the create title and posts a new event", async () => {
    const created = makeEvent({ id: 99, title: "Founding of Rome" });
    const fetchFn = mockFetch(() => ({ event: created }));
    const onSaved = vi.fn();

    render(<AddEventModal editEvent={null} defaultYear={1500} polities={[]} events={[]} onClose={() => {}} onSaved={onSaved} />);
    expect(screen.getByRole("heading", { name: "Add an event" })).toBeInTheDocument();

    await userEvent.type(screen.getByPlaceholderText(/founding of rome/i), "Founding of Rome");
    await userEvent.click(screen.getByRole("button", { name: /add event/i }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(created, "create"));
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("/api/events");
    expect(init?.method).toBe("POST");
  });

  it("defaults the start year from defaultYear", () => {
    mockFetch(() => ({}));
    render(<AddEventModal editEvent={null} defaultYear={-753} polities={[]} events={[]} onClose={() => {}} onSaved={() => {}} />);
    expect(screen.getByDisplayValue("-753")).toBeInTheDocument();
  });
});

describe("AddEventModal — edit", () => {
  it("prefills fields and PATCHes on save", async () => {
    const existing = makeEvent({ id: 42, title: "Existing Event", yearStart: 800 });
    const fetchFn = mockFetch(() => ({ event: { ...existing, title: "Renamed" } }));
    const onSaved = vi.fn();

    render(<AddEventModal editEvent={existing} defaultYear={null} polities={[]} events={[]} onClose={() => {}} onSaved={onSaved} />);
    expect(screen.getByRole("heading", { name: "Edit event" })).toBeInTheDocument();
    expect(screen.getByDisplayValue("Existing Event")).toBeInTheDocument();
    expect(screen.getByDisplayValue("800")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.anything(), "edit"));
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("/api/events/42");
    expect(init?.method).toBe("PATCH");
  });
});

describe("AddEventModal — Wikipedia enrichment", () => {
  it("fills an empty description from the enrich endpoint", async () => {
    const fetchFn = mockFetch((url) => {
      expect(url).toContain("/api/enrich?title=");
      return { imageUrl: "https://img", extract: "A concise summary.", sourceUrl: "https://src" };
    });

    render(<AddEventModal editEvent={null} defaultYear={1500} polities={[]} events={[]} onClose={() => {}} onSaved={() => {}} />);
    await userEvent.type(screen.getByPlaceholderText(/founding of rome/i), "Rome");
    await userEvent.click(screen.getByRole("button", { name: /wikipedia/i }));

    await waitFor(() =>
      expect(screen.getByDisplayValue("A concise summary.")).toBeInTheDocument(),
    );
    expect(fetchFn.mock.calls[0][0]).toContain("title=Rome");
  });

  it("warns when enriching without a title", async () => {
    mockFetch(() => ({}));
    render(<AddEventModal editEvent={null} defaultYear={null} polities={[]} events={[]} onClose={() => {}} onSaved={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: /wikipedia/i }));
    expect(await screen.findByText(/enter a title first/i)).toBeInTheDocument();
  });
});
