import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import YearSlice from "./YearSlice";
import { CATEGORIES } from "@/lib/taxonomy";
import { makeEvent } from "@/test/fixtures";

const ALL = new Set(CATEGORIES.map((c) => c.key));

describe("YearSlice", () => {
  it("groups nearby events by lane and shows a total count", () => {
    // both within the (era-appropriate) window around 1500
    const events = [
      makeEvent({ title: "Columbus", yearStart: 1497, lane: "europe" }),
      makeEvent({ title: "Aztec Fall", yearStart: 1504, lane: "americas", category: "war" }),
    ];
    render(
      <YearSlice events={events} year={1500} visibleCategories={ALL} onSelect={() => {}} onClose={() => {}} />,
    );
    expect(screen.getByText("Columbus")).toBeInTheDocument();
    expect(screen.getByText("Aztec Fall")).toBeInTheDocument();
    // lane headers
    expect(screen.getByText("Europe")).toBeInTheDocument();
    expect(screen.getByText("Americas")).toBeInTheDocument();
    // total badge
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("excludes events outside the proximity window", () => {
    const events = [
      makeEvent({ title: "Near", yearStart: 1505 }),
      makeEvent({ title: "FarAway", yearStart: 1900 }),
    ];
    render(
      <YearSlice events={events} year={1500} visibleCategories={ALL} onSelect={() => {}} onClose={() => {}} />,
    );
    expect(screen.getByText("Near")).toBeInTheDocument();
    expect(screen.queryByText("FarAway")).not.toBeInTheDocument();
  });

  it("respects category filters", () => {
    const events = [
      makeEvent({ title: "AWar", yearStart: 1500, category: "war" }),
      makeEvent({ title: "APolitics", yearStart: 1500, category: "politics" }),
    ];
    render(
      <YearSlice
        events={events}
        year={1500}
        visibleCategories={new Set(["politics"])}
        onSelect={() => {}}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText("APolitics")).toBeInTheDocument();
    expect(screen.queryByText("AWar")).not.toBeInTheDocument();
  });

  it("calls onSelect when an event is clicked", async () => {
    const onSelect = vi.fn();
    const e = makeEvent({ title: "Clickable", yearStart: 1500 });
    render(
      <YearSlice events={[e]} year={1500} visibleCategories={ALL} onSelect={onSelect} onClose={() => {}} />,
    );
    await userEvent.click(screen.getByText("Clickable"));
    expect(onSelect).toHaveBeenCalledWith(e);
  });

  it("shows an empty state when nothing is nearby", () => {
    render(
      <YearSlice events={[]} year={1500} visibleCategories={ALL} onSelect={() => {}} onClose={() => {}} />,
    );
    expect(screen.getByText(/nothing recorded/i)).toBeInTheDocument();
  });

  it("includes range events that span the year", () => {
    const events = [makeEvent({ title: "Long Empire", yearStart: 1300, yearEnd: 1700 })];
    render(
      <YearSlice events={events} year={1500} visibleCategories={ALL} onSelect={() => {}} onClose={() => {}} />,
    );
    expect(screen.getByText("Long Empire")).toBeInTheDocument();
  });

  describe("range mode", () => {
    const events = [
      makeEvent({ title: "In1450", yearStart: 1450, lane: "europe" }),
      makeEvent({ title: "In1550", yearStart: 1550, lane: "westasia" }),
      makeEvent({ title: "Overlapping", yearStart: 1200, yearEnd: 1600, lane: "eastasia" }),
      makeEvent({ title: "TooLate", yearStart: 1700, lane: "africa" }),
      makeEvent({ title: "TooEarly", yearStart: 1300, lane: "americas" }),
    ];

    it("lists every event overlapping [y0, y1] and only those", () => {
      render(
        <YearSlice
          events={events}
          year={1500}
          range={{ y0: 1400, y1: 1600 }}
          visibleCategories={ALL}
          onSelect={() => {}}
          onClose={() => {}}
        />,
      );
      expect(screen.getByText("In1450")).toBeInTheDocument();
      expect(screen.getByText("In1550")).toBeInTheDocument();
      expect(screen.getByText("Overlapping")).toBeInTheDocument(); // span crosses the range
      expect(screen.queryByText("TooLate")).not.toBeInTheDocument();
      expect(screen.queryByText("TooEarly")).not.toBeInTheDocument();
      // header shows the span, not a single moment
      expect(screen.getByText(/1,400 CE\s*–\s*1,600 CE/)).toBeInTheDocument();
    });

    it("offers a zoom-to-range button that fires the callback", async () => {
      const onZoomRange = vi.fn();
      render(
        <YearSlice
          events={events}
          year={1500}
          range={{ y0: 1400, y1: 1600 }}
          visibleCategories={ALL}
          onSelect={() => {}}
          onClose={() => {}}
          onZoomRange={onZoomRange}
        />,
      );
      await userEvent.click(screen.getByRole("button", { name: /zoom to range/i }));
      expect(onZoomRange).toHaveBeenCalled();
    });

    it("clears the range via the header button", async () => {
      const onClearRange = vi.fn();
      render(
        <YearSlice
          events={events}
          year={1500}
          range={{ y0: 1400, y1: 1600 }}
          visibleCategories={ALL}
          onSelect={() => {}}
          onClose={() => {}}
          onClearRange={onClearRange}
        />,
      );
      await userEvent.click(screen.getByRole("button", { name: /clear range/i }));
      expect(onClearRange).toHaveBeenCalled();
    });
  });
});
