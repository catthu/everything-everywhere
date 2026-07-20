import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ConnectModal from "./ConnectModal";
import { makeEvent, makeConnection } from "@/test/fixtures";

function mockFetch(impl: (url: string, init?: RequestInit) => unknown) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => ({
    ok: true,
    json: async () => impl(url, init),
  }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

beforeEach(() => vi.restoreAllMocks());
afterEach(() => vi.unstubAllGlobals());

const from = makeEvent({ id: 1, title: "Cause Event", yearStart: 1400 });
const to = makeEvent({ id: 2, title: "Effect Event", yearStart: 1500 });

describe("ConnectModal", () => {
  it("shows the from → to pair", () => {
    render(<ConnectModal from={from} to={to} onClose={() => {}} onCreated={() => {}} />);
    expect(screen.getByText("Cause Event")).toBeInTheDocument();
    expect(screen.getByText("Effect Event")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /draw a thread/i })).toBeInTheDocument();
  });

  it("offers all four thread kinds", () => {
    render(<ConnectModal from={from} to={to} onClose={() => {}} onCreated={() => {}} />);
    expect(screen.getByRole("button", { name: /cause → effect/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^influence$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /migration/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /descent/i })).toBeInTheDocument();
  });

  it("posts the chosen kind and label", async () => {
    const created = makeConnection({ id: 7, fromId: 1, toId: 2, kind: "migration", label: "moved" });
    const fetchFn = mockFetch(() => ({ connection: created }));
    const onCreated = vi.fn();

    render(<ConnectModal from={from} to={to} onClose={() => {}} onCreated={onCreated} />);
    await userEvent.click(screen.getByRole("button", { name: /migration/i }));
    await userEvent.type(screen.getByPlaceholderText(/blocked land routes/i), "moved");
    await userEvent.click(screen.getByRole("button", { name: /create thread/i }));

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created));
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("/api/connections");
    expect(init?.method).toBe("POST");
    const payload = JSON.parse(String(init?.body));
    expect(payload).toMatchObject({ fromId: 1, toId: 2, kind: "migration", label: "moved" });
  });

  it("surfaces a server error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, json: async () => ({ error: "Nope" }) })),
    );
    render(<ConnectModal from={from} to={to} onClose={() => {}} onCreated={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: /create thread/i }));
    expect(await screen.findByText("Nope")).toBeInTheDocument();
  });
});
