import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Toast from "./Toast";

describe("Toast", () => {
  it("renders nothing when there is no toast", () => {
    const { container } = render(<Toast toast={null} onDismiss={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the message", () => {
    render(<Toast toast={{ id: 1, message: "Saved!" }} onDismiss={() => {}} />);
    expect(screen.getByText("Saved!")).toBeInTheDocument();
  });

  it("fires the action and then dismisses", async () => {
    const onAction = vi.fn();
    const onDismiss = vi.fn();
    render(
      <Toast
        toast={{ id: 1, message: "Deleted", actionLabel: "Undo", onAction }}
        onDismiss={onDismiss}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onAction).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("dismisses via the close button", async () => {
    const onDismiss = vi.fn();
    render(<Toast toast={{ id: 1, message: "Hi" }} onDismiss={onDismiss} />);
    await userEvent.click(screen.getByRole("button", { name: /dismiss/i }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("hides the action button when no action is provided", () => {
    render(<Toast toast={{ id: 1, message: "Just info" }} onDismiss={() => {}} />);
    // only the dismiss button exists
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});
