import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DetailPanel from "./DetailPanel";
import { makeEvent, makeConnection } from "@/test/fixtures";
import type { Polity } from "@/lib/taxonomy";

function setup(overrides: Partial<Parameters<typeof DetailPanel>[0]> = {}) {
  const handlers = {
    onClose: vi.fn(),
    onLocate: vi.fn(),
    onJump: vi.fn(),
    onStartLink: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onDeleteConnection: vi.fn(),
    onEnrich: vi.fn(),
    onActivateStory: vi.fn(),
    onZoom: vi.fn(),
  };
  const event = makeEvent({ id: 10, title: "Selected", yearStart: 1500 });
  const props = { event, events: [event], connections: [], polities: [], stories: [], ...handlers, ...overrides };
  render(<DetailPanel {...props} />);
  return { ...handlers, event };
}

describe("DetailPanel", () => {
  it("renders title, year and description", () => {
    setup({ event: makeEvent({ title: "Fall of Rome", yearStart: 476, description: "It fell." }) });
    expect(screen.getByRole("heading", { name: "Fall of Rome" })).toBeInTheDocument();
    expect(screen.getByText("476 CE")).toBeInTheDocument();
    expect(screen.getByText("It fell.")).toBeInTheDocument();
  });

  it("renders nothing when no event is selected", () => {
    const { container } = render(
      <DetailPanel
        event={null}
        events={[]}
        connections={[]}
        polities={[]}
        onClose={() => {}}
        onLocate={() => {}}
        onJump={() => {}}
        onStartLink={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onDeleteConnection={() => {}}
        onEnrich={() => {}}
        stories={[]}
        onActivateStory={() => {}}
        onZoom={() => {}}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("fires Edit and Delete", async () => {
    const { onEdit, onDelete, event } = setup();
    await userEvent.click(screen.getByRole("button", { name: /edit/i }));
    await userEvent.click(screen.getByRole("button", { name: /delete/i }));
    expect(onEdit).toHaveBeenCalledWith(event);
    expect(onDelete).toHaveBeenCalledWith(event);
  });

  it("shows Enrich only when there is no image, and fires it", async () => {
    const { onEnrich, event } = setup();
    const btn = screen.getByRole("button", { name: /enrich/i });
    await userEvent.click(btn);
    expect(onEnrich).toHaveBeenCalledWith(event);
  });

  it("hides Enrich and renders an image when imageUrl is set", () => {
    setup({ event: makeEvent({ imageUrl: "https://x/pic.jpg", title: "Pretty" }) });
    expect(screen.queryByRole("button", { name: /enrich/i })).not.toBeInTheDocument();
    expect(document.querySelector("img")).toBeInTheDocument();
  });

  it("offers Show on map only when geolocated", async () => {
    const { onLocate } = setup({ event: makeEvent({ id: 10, lat: 41.9, lng: 12.5 }) });
    const btn = screen.getByRole("button", { name: /show on map/i });
    await userEvent.click(btn);
    expect(onLocate).toHaveBeenCalled();
  });

  it("lists connections and jumps when one is clicked", async () => {
    const selected = makeEvent({ id: 10, title: "Selected", yearStart: 1500 });
    const effect = makeEvent({ id: 20, title: "The Effect", yearStart: 1600 });
    const conn = makeConnection({ id: 100, fromId: 10, toId: 20, label: "caused" });
    const onJump = vi.fn();
    render(
      <DetailPanel
        event={selected}
        events={[selected, effect]}
        connections={[conn]}
        polities={[]}
        onClose={() => {}}
        onLocate={() => {}}
        onJump={onJump}
        onStartLink={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onDeleteConnection={() => {}}
        onEnrich={() => {}}
        stories={[]}
        onActivateStory={() => {}}
        onZoom={() => {}}
      />,
    );
    expect(screen.getByText("The Effect")).toBeInTheDocument();
    expect(screen.getByText("caused")).toBeInTheDocument();
    await userEvent.click(screen.getByText("The Effect"));
    expect(onJump).toHaveBeenCalledWith(effect);
  });

  it("removes a thread via its delete control", async () => {
    const selected = makeEvent({ id: 10, title: "Selected" });
    const effect = makeEvent({ id: 20, title: "Effect" });
    const conn = makeConnection({ id: 100, fromId: 10, toId: 20 });
    const onDeleteConnection = vi.fn();
    render(
      <DetailPanel
        event={selected}
        events={[selected, effect]}
        connections={[conn]}
        polities={[]}
        onClose={() => {}}
        onLocate={() => {}}
        onJump={() => {}}
        onStartLink={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onDeleteConnection={onDeleteConnection}
        onEnrich={() => {}}
        stories={[]}
        onActivateStory={() => {}}
        onZoom={() => {}}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /remove this thread/i }));
    expect(onDeleteConnection).toHaveBeenCalledWith(conn);
  });

  it("closes via the close button", async () => {
    const { onClose } = setup();
    await userEvent.click(screen.getByRole("button", { name: /close details/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("lists sources (plus any sourceUrl) as links", () => {
    setup({
      event: makeEvent({
        title: "Cited",
        sourceUrl: "https://en.wikipedia.org/wiki/Thing",
        sources: [{ title: "World History Encyclopedia", url: "https://worldhistory.org/x" }],
      }),
    });
    expect(screen.getByText("Sources")).toBeInTheDocument();
    const whe = screen.getByRole("link", { name: /World History Encyclopedia/ });
    expect(whe).toHaveAttribute("href", "https://worldhistory.org/x");
    // the sourceUrl becomes a source too (labeled by host)
    expect(screen.getByRole("link", { name: /en\.wikipedia\.org/ })).toBeInTheDocument();
  });

  it("shows no Sources section when there are none", () => {
    setup({ event: makeEvent({ sourceUrl: null, sources: [] }) });
    expect(screen.queryByText("Sources")).not.toBeInTheDocument();
  });

  it("lists the stories an event is part of and activates one on click", async () => {
    const onActivateStory = vi.fn();
    const event = makeEvent({ id: 10, title: "Columbus" });
    render(
      <DetailPanel
        event={event}
        events={[event]}
        connections={[]}
        polities={[]}
        stories={[
          { id: 1, title: "Age of Exploration", description: "", color: "#2dd4bf", eventIds: [10] },
        ]}
        onActivateStory={onActivateStory}
        onZoom={() => {}}
        onClose={() => {}}
        onLocate={() => {}}
        onJump={() => {}}
        onStartLink={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onDeleteConnection={() => {}}
        onEnrich={() => {}}
      />,
    );
    expect(screen.getByText("Part of")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Age of Exploration/ }));
    expect(onActivateStory).toHaveBeenCalledWith(1);
  });

  it("shows a parent chip and a 'Contains N → zoom in' control", async () => {
    const onJump = vi.fn();
    const onZoom = vi.fn();
    const parent = makeEvent({ id: 1, title: "World War II" });
    const child = makeEvent({ id: 2, title: "D-Day", parentId: 1 });
    const grandchild = makeEvent({ id: 3, title: "Beach landing", parentId: 2 });
    // view the child: it has a parent (WWII) and a child (grandchild)
    setup({
      event: child,
      events: [parent, child, grandchild],
      onJump,
      onZoom,
    });
    // parent chip jumps up
    await userEvent.click(screen.getByRole("button", { name: /part of.*World War II/i }));
    expect(onJump).toHaveBeenCalledWith(parent);
    // contains-N control zooms in
    await userEvent.click(screen.getByRole("button", { name: /Contains 1 events/i }));
    expect(onZoom).toHaveBeenCalledWith(child);
  });

  it("shows Spanned region chips for a multi-region event", () => {
    const ww2 = makeEvent({
      id: 7,
      title: "World War II",
      lane: "global",
      regions: ["europe", "eastasia", "americas"],
    });
    setup({ event: ww2, events: [ww2] });
    expect(screen.getByText("Spanned")).toBeInTheDocument();
    expect(screen.getByText("Europe")).toBeInTheDocument();
    expect(screen.getByText("East Asia")).toBeInTheDocument();
    expect(screen.getByText("Americas")).toBeInTheDocument();
  });

  it("shows no Spanned row for a single-region event", () => {
    setup({ event: makeEvent({ id: 8, regions: [] }) });
    expect(screen.queryByText("Spanned")).not.toBeInTheDocument();
  });

  it("shows the polity name and lifespan when the event has one", () => {
    const byzantium: Polity = {
      id: 5,
      name: "Byzantine Empire",
      lane: "westasia",
      startYear: 330,
      endYear: 1453,
      parentId: null,
      successorId: null,
    };
    const event = makeEvent({ id: 10, title: "Fall of Constantinople", yearStart: 1453, polityId: 5 });
    render(
      <DetailPanel
        event={event}
        events={[event]}
        connections={[]}
        polities={[byzantium]}
        onClose={() => {}}
        onLocate={() => {}}
        onJump={() => {}}
        onStartLink={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onDeleteConnection={() => {}}
        onEnrich={() => {}}
        stories={[]}
        onActivateStory={() => {}}
        onZoom={() => {}}
      />,
    );
    expect(screen.getByText("Byzantine Empire")).toBeInTheDocument();
    expect(screen.getByText(/330 CE–1,453 CE/)).toBeInTheDocument();
  });
});
