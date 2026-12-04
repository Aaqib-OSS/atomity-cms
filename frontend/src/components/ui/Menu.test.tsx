// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Menu, type MenuItem } from "./Menu";

afterEach(cleanup);

function renderMenu(items: (MenuItem | "separator")[]) {
  render(
    <Menu
      items={items}
      trigger={(props) => (
        <button type="button" {...props}>
          More actions
        </button>
      )}
    />,
  );
  const trigger = screen.getByRole("button", { name: "More actions" });
  fireEvent.click(trigger);
  return trigger;
}

const item = (label: string, extra: Partial<MenuItem> = {}): MenuItem => ({ label, onSelect: vi.fn(), ...extra });
const press = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key });
const focused = () => document.activeElement?.textContent;

describe("Menu keyboard navigation : Issue #45", () => {
  it("moves focus to the first enabled item when it opens", () => {
    renderMenu([item("Duplicate", { disabled: true }), item("Unpublish"), item("Archive")]);
    expect(focused()).toBe("Unpublish");
  });

  it("moves with Arrow keys, skipping disabled items and wrapping around", () => {
    renderMenu([item("Duplicate"), item("Unpublish", { disabled: true }), "separator", item("Archive")]);

    press("ArrowDown");
    expect(focused()).toBe("Archive");
    press("ArrowDown");
    expect(focused()).toBe("Duplicate");
    press("ArrowUp");
    expect(focused()).toBe("Archive");
  });

  it("jumps to the first and last item with Home and End", () => {
    renderMenu([item("Duplicate"), item("Unpublish"), item("Archive")]);

    press("End");
    expect(focused()).toBe("Archive");
    press("Home");
    expect(focused()).toBe("Duplicate");
  });

  it("closes on Escape and returns focus to the trigger", () => {
    const trigger = renderMenu([item("Duplicate")]);

    press("Escape");

    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("returns focus to the trigger before running the selected action", () => {
    let focusedDuringSelect: Element | null = null;
    const archive = item("Archive", {
      onSelect: vi.fn(() => {
        focusedDuringSelect = document.activeElement;
      }),
    });
    const trigger = renderMenu([item("Duplicate"), archive]);

    press("ArrowDown");
    fireEvent.click(document.activeElement!);

    expect(archive.onSelect).toHaveBeenCalledTimes(1);
    expect(focusedDuringSelect).toBe(trigger);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("closes on Tab without trapping focus", () => {
    renderMenu([item("Duplicate")]);
    press("Tab");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("closes on Shift+Tab without trapping focus", () => {
    renderMenu([item("Duplicate")]);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Tab", shiftKey: true });
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
