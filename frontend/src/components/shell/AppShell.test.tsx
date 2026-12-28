// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "./AppShell";
import { useBlockNavigation } from "./NavigationGuard";
import { SIDEBAR_ID } from "./Sidebar";

const nav = vi.hoisted(() => ({
  pathname: "/content",
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, refresh: nav.refresh }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
    ...props
  }: {
    href: string;
    children?: React.ReactNode;
    onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} onClick={onClick} {...props}>
      {children}
    </a>
  ),
}));

function installMatchMedia(matches: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches,
    media: "(width < 48rem)",
    addEventListener: (type: string, listener: () => void) => {
      if (type === "change") listeners.add(listener);
    },
    removeEventListener: (type: string, listener: () => void) => {
      if (type === "change") listeners.delete(listener);
    },
  };
  // Same matchMedia stub as ContentEditorCanvas.test.tsx, plus the change
  // listener the shell subscribes to. jsdom does not evaluate Tailwind breakpoints.
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockReturnValue(query),
  });
  return {
    setMatches(next: boolean) {
      act(() => {
        query.matches = next;
        listeners.forEach((listener) => listener());
      });
    },
  };
}

function DirtyScreen() {
  useBlockNavigation(true);
  return <p>Unsaved screen</p>;
}

function sidebar() {
  const element = document.getElementById(SIDEBAR_ID);
  if (!element) throw new Error("sidebar missing");
  return element;
}

function toggle() {
  return screen.getByRole("button", { name: "Toggle sidebar" });
}

function backdrop() {
  return document.querySelector("[data-shell-backdrop]");
}

beforeEach(() => {
  nav.pathname = "/content";
  nav.push.mockReset();
  installMatchMedia(false);
  // jsdom has no layout, so every element reports zero rects and the focus
  // filter would skip everything. Pretend elements are visible, as Modal.test does.
  vi.spyOn(Element.prototype, "getClientRects").mockImplementation(() => [{}] as unknown as DOMRectList);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("AppShell sidebar : Issue #64", () => {
  it("leaves desktop markup visible and active by default", () => {
    render(
      <AppShell>
        <p>Content area</p>
      </AppShell>,
    );
    const rail = sidebar();
    expect(rail.hasAttribute("inert")).toBe(false);
    expect(rail.getAttribute("aria-hidden")).not.toBe("true");
    expect(rail.hasAttribute("hidden")).toBe(false);
    expect(rail.classList.contains("hidden")).toBe(false);
    expect(rail.classList.contains("max-md:hidden")).toBe(true);
    expect(rail.classList.contains("motion-reduce:transition-none")).toBe(true);
    expect(rail.style.width).toBe("var(--shell-sidebar-w)");
    expect(rail.getAttribute("role")).not.toBe("dialog");
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(toggle().getAttribute("aria-controls")).toBe(SIDEBAR_ID);
    expect(backdrop()).toBeNull();
    expect(screen.getByText("Content area")).toBeTruthy();
  });

  it("does not mark the sidebar inert in server markup, even if matchMedia would be mobile", () => {
    installMatchMedia(true);
    const html = renderToString(
      <AppShell>
        <p>Content area</p>
      </AppShell>,
    );
    const aside = html.slice(html.indexOf("<aside"), html.indexOf(">", html.indexOf("<aside")) + 1);
    expect(aside).not.toContain("inert");
    expect(aside).not.toContain("aria-hidden");
    expect(html).not.toContain("inert");
    expect(html).toContain("max-md:hidden");
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain(`aria-controls="${SIDEBAR_ID}"`);
    expect(html).not.toContain("data-shell-backdrop");
  });

  it("opens the mobile drawer from the toggle with aria-expanded and aria-controls", () => {
    installMatchMedia(true);
    render(
      <AppShell>
        <p>Content area</p>
      </AppShell>,
    );
    const rail = sidebar();
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(rail.hasAttribute("inert")).toBe(true);
    expect(rail.getAttribute("aria-hidden")).toBe("true");
    expect(rail.classList.contains("max-md:hidden")).toBe(true);
    expect(backdrop()).toBeNull();

    fireEvent.click(toggle());

    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(toggle().getAttribute("aria-controls")).toBe(rail.id);
    expect(rail.hasAttribute("inert")).toBe(false);
    expect(rail.getAttribute("aria-hidden")).not.toBe("true");
    expect(rail.getAttribute("role")).toBe("dialog");
    expect(rail.getAttribute("aria-modal")).toBe("true");
    expect(rail.classList.contains("max-md:hidden")).toBe(false);
    expect(rail.classList.contains("max-md:fixed")).toBe(true);
    expect(rail.style.width).toBe("var(--shell-sidebar-w)");
    expect(backdrop()).toBeTruthy();
    expect(screen.getByText("Admin")).toBeTruthy();
  });

  it("renders the mobile drawer expanded even when the desktop sidebar is collapsed", () => {
    const media = installMatchMedia(false);
    render(
      <AppShell>
        <p>Content area</p>
      </AppShell>,
    );
    fireEvent.click(toggle());
    expect(sidebar().style.width).toBe("var(--shell-sidebar-w-collapsed)");
    expect(sidebar().textContent).not.toContain("Media");
    expect(sidebar().textContent).not.toContain("Admin");

    media.setMatches(true);
    // Closed, so the drawer is inert: the expanded labels are in the DOM but not in the accessibility tree.
    expect(sidebar().style.width).toBe("var(--shell-sidebar-w)");
    expect(sidebar().textContent).toContain("Media");
    expect(sidebar().textContent).toContain("Admin");
    expect(sidebar().querySelector('[aria-label="Account menu"]')).toBeTruthy();

    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(sidebar().style.width).toBe("var(--shell-sidebar-w)");
    expect(screen.getByText("Admin")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeTruthy();
  });

  it("closes the drawer on Escape, backdrop click, and route change", () => {
    installMatchMedia(true);
    const view = render(
      <AppShell>
        <p>Content area</p>
      </AppShell>,
    );
    fireEvent.click(toggle());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(backdrop()).toBeNull();
    expect(sidebar().hasAttribute("inert")).toBe(true);

    fireEvent.click(toggle());
    fireEvent.mouseDown(backdrop()!);
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(backdrop()).toBeNull();

    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    nav.pathname = "/media";
    view.rerender(
      <AppShell>
        <p>Media area</p>
      </AppShell>,
    );
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(backdrop()).toBeNull();
    expect(sidebar().hasAttribute("inert")).toBe(true);
  });

  it("stays open when GuardedLink cancels navigation, and closes only after the path changes", async () => {
    installMatchMedia(true);
    const view = render(
      <AppShell>
        <DirtyScreen />
      </AppShell>,
    );
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole("link", { name: "Media" }));

    expect(screen.getByRole("dialog", { name: "Discard unsaved changes?" })).toBeTruthy();
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(nav.push).not.toHaveBeenCalled();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Discard unsaved changes?" })).toBeNull();
    expect(toggle().getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(screen.getByRole("link", { name: "Media" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Discard unsaved changes?" })).toBeNull();
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(nav.push).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("link", { name: "Media" }));
    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/media"));
    expect(toggle().getAttribute("aria-expanded")).toBe("true");

    nav.pathname = "/media";
    view.rerender(
      <AppShell>
        <DirtyScreen />
      </AppShell>,
    );
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(backdrop()).toBeNull();
  });

  it("moves focus into the drawer and returns it to the toggle", () => {
    installMatchMedia(true);
    render(
      <AppShell>
        <p>Content area</p>
      </AppShell>,
    );
    fireEvent.click(toggle());
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "atomity-cms — content" }));
    expect(sidebar().contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.activeElement).toBe(toggle());
  });

  it("traps Tab inside the open drawer", () => {
    installMatchMedia(true);
    render(
      <AppShell>
        <p>Content area</p>
      </AppShell>,
    );
    fireEvent.click(toggle());
    const first = screen.getByRole("link", { name: "atomity-cms — content" });
    const last = screen.getByRole("button", { name: "Account menu" });

    last.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(first);

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it("resets mobileOpen when the viewport widens to desktop", () => {
    const media = installMatchMedia(true);
    render(
      <AppShell>
        <p>Content area</p>
      </AppShell>,
    );
    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(backdrop()).toBeTruthy();

    media.setMatches(false);
    expect(backdrop()).toBeNull();
    expect(sidebar().hasAttribute("inert")).toBe(false);
    expect(sidebar().getAttribute("aria-hidden")).not.toBe("true");
    // Desktop rail was never collapsed, so the toggle reports expanded, not the old drawer state.
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(sidebar().style.width).toBe("var(--shell-sidebar-w)");

    media.setMatches(true);
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(backdrop()).toBeNull();
    expect(sidebar().hasAttribute("inert")).toBe(true);
  });

  it("still collapses and expands the sidebar on desktop", () => {
    installMatchMedia(false);
    render(
      <AppShell>
        <p>Content area</p>
      </AppShell>,
    );
    const rail = sidebar();

    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(toggle().getAttribute("aria-controls")).toBe(SIDEBAR_ID);
    expect(rail.style.width).toBe("var(--shell-sidebar-w-collapsed)");
    expect(rail.textContent).not.toContain("Media");
    expect(rail.hasAttribute("inert")).toBe(false);
    expect(rail.classList.contains("max-md:fixed")).toBe(false);
    expect(backdrop()).toBeNull();
    expect(document.activeElement).not.toBe(screen.getByRole("link", { name: "atomity-cms — content" }));

    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(rail.style.width).toBe("var(--shell-sidebar-w)");
    expect(rail.textContent).toContain("Media");
    expect(screen.getByText("Admin")).toBeTruthy();
    expect(backdrop()).toBeNull();
  });
});
