// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Page } from "@/types/api";
import type { PostListParams, PostSummary } from "@/types/post";
import { ContentListCanvas } from "./ContentListCanvas";
import { TYPES } from "./form.fixtures";

// Mock only the boundaries: the network and the router. The router is a small in-memory history that really
// updates the URL after push/replace and on back/forward, so these tests assert the resulting URL and not just
// which router method was called. (A mock that never changes the URL cannot catch synchronisation bugs.)
const api = vi.hoisted(() => ({
  getContentTypes: vi.fn(),
  listPosts: vi.fn(),
}));
const nav = vi.hoisted(() => {
  const state = { history: ["/content"], index: 0, hold: false, queued: [] as Array<() => void> };
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());
  /** Runs a navigation now, or queues it while `hold` is on to simulate a router that applies it a moment later. */
  const apply = (change: () => void) => {
    if (state.hold) state.queued.push(() => { change(); emit(); });
    else { change(); emit(); }
  };
  return {
    state,
    get href() {
      return state.history[state.index];
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    push: vi.fn((href: string) =>
      apply(() => {
        state.history = [...state.history.slice(0, state.index + 1), href];
        state.index = state.history.length - 1;
      }),
    ),
    replace: vi.fn((href: string) =>
      apply(() => {
        state.history = state.history.map((entry, i) => (i === state.index ? href : entry));
      }),
    ),
    back() {
      state.index = Math.max(0, state.index - 1);
      emit();
    },
    forward() {
      state.index = Math.min(state.history.length - 1, state.index + 1);
      emit();
    },
    flush() {
      const queued = state.queued;
      state.queued = [];
      queued.forEach((run) => run());
    },
    reset(href: string) {
      state.history = [href];
      state.index = 0;
      state.hold = false;
      state.queued = [];
    },
  };
});
vi.mock("./api", () => api);
vi.mock("next/navigation", async () => {
  const { useMemo, useSyncExternalStore } = await import("react");
  const router = { push: nav.push, replace: nav.replace };
  return {
    useRouter: () => router,
    useSearchParams: () => {
      const href = useSyncExternalStore(nav.subscribe, () => nav.href, () => nav.href);
      return useMemo(() => new URLSearchParams(href.split("?")[1] ?? ""), [href]);
    },
  };
});

const ROW: PostSummary = {
  id: "p1",
  type: "news",
  title: "Audit log",
  slug: "audit-log",
  excerpt: "",
  status: "DRAFT",
  publishedAt: null,
  updatedAt: "2026-12-01T10:00:00Z",
};

function pageOf(params: PostListParams, totalPages = 3): Page<PostSummary> {
  const page = params.page ?? 0;
  return {
    items: page < totalPages ? [ROW] : [],
    meta: { page, size: 10, totalElements: totalPages * 10, totalPages },
  };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Longer than the search debounce, so a timer that should have been cancelled has had time to fire. */
const PAST_DEBOUNCE = 450;

function renderList(href: string) {
  nav.reset(href);
  return render(<ContentListCanvas />);
}

const searchBox = () => screen.getByRole("searchbox", { name: "Search content" }) as HTMLInputElement;
const typeSelect = () => screen.getByLabelText("Filter by type") as HTMLSelectElement;
const statusSelect = () => screen.getByLabelText("Filter by status") as HTMLSelectElement;
const lastRequest = (): PostListParams => api.listPosts.mock.lastCall![0];

async function listLoaded() {
  await screen.findByText("Audit log");
  await waitFor(() => expect(screen.getByRole("option", { name: "Career" })).toBeTruthy());
}

beforeEach(() => {
  vi.clearAllMocks();
  api.getContentTypes.mockResolvedValue(TYPES);
  api.listPosts.mockImplementation(async (params: PostListParams) => pageOf(params));
});

afterEach(() => {
  cleanup();
});

// jsdom checks the responsive markup. Real viewport behaviour is verified in a browser.
describe("ContentListCanvas : compact table structure", () => {
  const hiddenOnNarrowCard = "@max-[32rem]:hidden";

  it("pairs the compact metadata with the visibility classes on the wide columns", async () => {
    renderList("/content");
    await listLoaded();

    const table = screen.getByRole("table", { name: "Content" }) as HTMLTableElement;
    const columns = table.querySelectorAll("col");
    const header = table.rows[0];
    const row = table.rows[1];
    expect(table.parentElement?.classList.contains("@container")).toBe(true);

    for (const index of [1, 2]) {
      expect(columns[index].classList.contains(hiddenOnNarrowCard)).toBe(true);
      expect(header.cells[index].classList.contains(hiddenOnNarrowCard)).toBe(true);
      expect(row.cells[index].classList.contains(hiddenOnNarrowCard)).toBe(true);
    }

    const title = within(row.cells[0]);
    const compactMetadata = title.getByText("draft").parentElement;
    expect(compactMetadata?.textContent).toContain(row.cells[1].textContent);
    expect(compactMetadata?.classList.contains("hidden")).toBe(true);
    expect(compactMetadata?.classList.contains("@max-[32rem]:flex")).toBe(true);
    expect(within(header.cells[0]).getByRole("button", { name: "Title" })).toBeTruthy();
    expect(within(header.cells[3]).getByRole("button", { name: "Updated" })).toBeTruthy();

    fireEvent.keyDown(row, { key: "Enter" });
    expect(nav.push).toHaveBeenCalledWith("/content/p1");
  });

  it("uses the same responsive visibility in the loading rows", () => {
    renderList("/content");

    const table = screen.getByRole("table", { name: "Content" }) as HTMLTableElement;
    const loadingRows = Array.from(table.tBodies[0].rows);
    expect(loadingRows.length).toBeGreaterThan(0);
    for (const row of loadingRows) {
      expect(row.cells[1].classList.contains(hiddenOnNarrowCard)).toBe(true);
      expect(row.cells[2].classList.contains(hiddenOnNarrowCard)).toBe(true);
    }
  });
});

describe("ContentListCanvas : state comes from the URL", () => {
  it("loads the list for the filters, search, sort and page in the URL and shows them in the controls", async () => {
    renderList("/content?type=news&status=DRAFT&q=audit&sort=title&direction=asc&page=2");
    await listLoaded();

    expect(lastRequest()).toMatchObject({ type: "news", status: "DRAFT", q: "audit", sort: "title", direction: "asc", page: 1, size: 10 });
    expect(typeSelect().value).toBe("news");
    expect(statusSelect().value).toBe("DRAFT");
    expect(searchBox().value).toBe("audit");
    expect(screen.getByText("2 / 3")).toBeTruthy();
  });

  it("falls back to the defaults for invalid parameters", async () => {
    renderList("/content?status=NOPE&page=abc&sort=bogus&direction=up&type=a%2Fb");
    await listLoaded();

    expect(lastRequest()).toMatchObject({ type: undefined, status: undefined, q: "", sort: "updatedAt", direction: "desc", page: 0 });
  });

  it("shows a type from the URL that is not in the type list as the active filter, not as All types", async () => {
    renderList("/content?type=ghost");
    await listLoaded();

    expect(typeSelect().value).toBe("ghost");
  });
});

describe("ContentListCanvas : filter, sort and page changes add a history entry", () => {
  it("changing a filter pushes a new entry and goes back to the first page", async () => {
    renderList("/content?type=news&page=3");
    await listLoaded();

    fireEvent.change(statusSelect(), { target: { value: "DRAFT" } });

    expect(nav.push).toHaveBeenCalledWith("/content?type=news&status=DRAFT");
    expect(nav.replace).not.toHaveBeenCalled();
    expect(nav.href).toBe("/content?type=news&status=DRAFT");
    expect(nav.state.history).toHaveLength(2);
    await waitFor(() => expect(lastRequest()).toMatchObject({ status: "DRAFT", page: 0 }));
  });

  it("changing the type filter pushes a new entry", async () => {
    renderList("/content");
    await listLoaded();

    fireEvent.change(typeSelect(), { target: { value: "career" } });

    expect(nav.href).toBe("/content?type=career");
    expect(nav.push).toHaveBeenCalledTimes(1);
  });

  it("changing the sort pushes a new entry", async () => {
    renderList("/content");
    await listLoaded();

    // Updated is sorted newest first by default, so a click flips it.
    fireEvent.click(screen.getByRole("button", { name: /Updated/ }));
    expect(nav.href).toBe("/content?direction=asc");

    fireEvent.click(screen.getByRole("button", { name: /Title/ }));
    expect(nav.href).toBe("/content?sort=title&direction=asc");
    expect(nav.push).toHaveBeenCalledTimes(2);
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("paging pushes a new entry with a one-based page, and Back returns to the previous page", async () => {
    renderList("/content?type=news");
    await listLoaded();

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(nav.href).toBe("/content?type=news&page=2");
    expect(nav.push).toHaveBeenCalledTimes(1);

    act(() => nav.back());
    expect(nav.href).toBe("/content?type=news");
    await waitFor(() => expect(lastRequest()).toMatchObject({ page: 0 }));
  });

  it("does not add an entry when a change would not alter the URL", async () => {
    renderList("/content?type=news");
    await listLoaded();

    fireEvent.change(typeSelect(), { target: { value: "news" } });

    expect(nav.push).not.toHaveBeenCalled();
  });
});

describe("ContentListCanvas : debounced search replaces the current entry", () => {
  it("writes the search to the URL once, after the pause, without adding history entries", async () => {
    renderList("/content?type=news&page=2");
    await listLoaded();

    fireEvent.change(searchBox(), { target: { value: "au" } });
    fireEvent.change(searchBox(), { target: { value: "audit" } });
    expect(nav.href).toBe("/content?type=news&page=2");

    await waitFor(() => expect(nav.href).toBe("/content?type=news&q=audit"));
    expect(nav.replace).toHaveBeenCalledTimes(1);
    expect(nav.push).not.toHaveBeenCalled();
    expect(nav.state.history).toHaveLength(1);
    await waitFor(() => expect(lastRequest()).toMatchObject({ q: "audit", page: 0 }));
  });

  it("keeps what the user typed while an earlier search is still arriving in the URL", async () => {
    renderList("/content");
    await listLoaded();
    nav.state.hold = true;

    fireEvent.change(searchBox(), { target: { value: "foo" } });
    await waitFor(() => expect(nav.replace).toHaveBeenCalledTimes(1));
    // The router has not applied "foo" yet; the user keeps typing.
    fireEvent.change(searchBox(), { target: { value: "foo bar" } });
    act(() => {
      nav.state.hold = false;
      nav.flush();
    });

    expect(nav.href).toBe("/content?q=foo");
    expect(searchBox().value).toBe("foo bar");
    await waitFor(() => expect(nav.href).toBe("/content?q=foo+bar"));
    expect(searchBox().value).toBe("foo bar");
  });

  it("does not drop a trailing space the user is typing", async () => {
    renderList("/content");
    await listLoaded();

    fireEvent.change(searchBox(), { target: { value: "audit " } });
    await waitFor(() => expect(nav.href).toBe("/content?q=audit"));

    expect(searchBox().value).toBe("audit ");
  });

  it("a filter change takes the text typed so far with it and cancels the pending write", async () => {
    renderList("/content");
    await listLoaded();

    fireEvent.change(searchBox(), { target: { value: "audit" } });
    fireEvent.change(statusSelect(), { target: { value: "DRAFT" } });
    expect(nav.href).toBe("/content?status=DRAFT&q=audit");

    await wait(PAST_DEBOUNCE);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(nav.href).toBe("/content?status=DRAFT&q=audit");
  });
});

describe("ContentListCanvas : pending search is cancelled by Back, Forward and Clear", () => {
  it("Back before the pause ends leaves the URL it reached and resets the search box", async () => {
    renderList("/content?type=news");
    await listLoaded();
    fireEvent.change(statusSelect(), { target: { value: "DRAFT" } });
    expect(nav.href).toBe("/content?type=news&status=DRAFT");

    fireEvent.change(searchBox(), { target: { value: "abc" } });
    act(() => nav.back());
    expect(nav.href).toBe("/content?type=news");
    expect(searchBox().value).toBe("");

    await wait(PAST_DEBOUNCE);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(nav.href).toBe("/content?type=news");
    expect(searchBox().value).toBe("");
  });

  it("Forward before the pause ends leaves the URL it reached", async () => {
    renderList("/content?type=news");
    await listLoaded();
    fireEvent.change(statusSelect(), { target: { value: "DRAFT" } });
    act(() => nav.back());

    fireEvent.change(searchBox(), { target: { value: "xyz" } });
    act(() => nav.forward());
    expect(nav.href).toBe("/content?type=news&status=DRAFT");

    await wait(PAST_DEBOUNCE);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(nav.href).toBe("/content?type=news&status=DRAFT");
    expect(searchBox().value).toBe("");
  });

  it("Clear filters with a search that is still pending does not bring that search back", async () => {
    renderList("/content?type=news&q=audit");
    await listLoaded();

    fireEvent.change(searchBox(), { target: { value: "other" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(nav.href).toBe("/content");
    expect(searchBox().value).toBe("");

    await wait(PAST_DEBOUNCE);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(nav.href).toBe("/content");
    expect(searchBox().value).toBe("");
  });

  it("Clear filters with a search already in the URL adds a history entry and resets everything", async () => {
    renderList("/content?type=news&status=DRAFT&q=audit&page=2");
    await listLoaded();

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(nav.push).toHaveBeenCalledWith("/content");
    expect(nav.state.history).toHaveLength(2);
    expect(searchBox().value).toBe("");
    expect(typeSelect().value).toBe("");
    expect(statusSelect().value).toBe("");
    await wait(PAST_DEBOUNCE);
    expect(nav.href).toBe("/content");
    await waitFor(() => expect(lastRequest()).toMatchObject({ type: undefined, status: undefined, q: "", page: 0 }));
  });

  it("Clear filters with only unsent search text clears the box without a navigation", async () => {
    renderList("/content");
    await listLoaded();

    fireEvent.change(searchBox(), { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(searchBox().value).toBe("");
    await wait(PAST_DEBOUNCE);
    expect(nav.push).not.toHaveBeenCalled();
    expect(nav.replace).not.toHaveBeenCalled();
    expect(nav.href).toBe("/content");
  });
});

describe("ContentListCanvas : opening an item and coming back", () => {
  it("opens the editor with the list view in returnTo", async () => {
    renderList("/content?type=news&status=DRAFT&page=2");
    await listLoaded();

    fireEvent.click(screen.getByText("Audit log"));

    expect(nav.push).toHaveBeenCalledWith("/content/p1?returnTo=%2Fcontent%3Ftype%3Dnews%26status%3DDRAFT%26page%3D2");
  });

  it("opens the editor without returnTo when the list has no view state", async () => {
    renderList("/content");
    await listLoaded();

    fireEvent.click(screen.getByText("Audit log"));

    expect(nav.push).toHaveBeenCalledWith("/content/p1");
  });

  it("includes search text that has not reached the URL yet, and the restored list keeps its search and page", async () => {
    const view = renderList("/content?type=news&page=2");
    await listLoaded();

    fireEvent.change(searchBox(), { target: { value: "audit" } });
    fireEvent.click(screen.getByText("Audit log"));
    const target = nav.push.mock.lastCall![0] as string;
    expect(target).toBe("/content/p1?returnTo=%2Fcontent%3Ftype%3Dnews%26q%3Daudit%26page%3D2");
    view.unmount();

    // The editor's "Content" link leads to the list view carried in returnTo.
    const returnTo = new URL(target, "http://localhost").searchParams.get("returnTo")!;
    api.listPosts.mockClear();
    renderList(returnTo);
    await listLoaded();

    expect(searchBox().value).toBe("audit");
    expect(lastRequest()).toMatchObject({ type: "news", q: "audit", page: 1 });
    await wait(PAST_DEBOUNCE);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(nav.href).toBe("/content?type=news&q=audit&page=2");
    expect(searchBox().value).toBe("audit");
  });
});

describe("ContentListCanvas : out-of-range pages", () => {
  it("clamps a page past the end to the last page, replacing the entry instead of showing an empty list", async () => {
    api.listPosts.mockImplementation(async (params: PostListParams) => pageOf(params, 2));
    renderList("/content?type=news&page=9");

    await waitFor(() => expect(nav.href).toBe("/content?type=news&page=2"));
    expect(nav.replace).toHaveBeenCalledWith("/content?type=news&page=2");
    expect(nav.push).not.toHaveBeenCalled();
    expect(nav.state.history).toHaveLength(1);
    await screen.findByText("Audit log");
    expect(screen.queryByText("Nothing matches")).toBeNull();
    expect(screen.queryByText("No content yet")).toBeNull();
  });

  it("clamps to the first page when the filtered list has no results at all", async () => {
    api.listPosts.mockImplementation(async (params: PostListParams) => ({
      items: [],
      meta: { page: params.page ?? 0, size: 10, totalElements: 0, totalPages: 0 },
    }));
    renderList("/content?q=zzz&page=4");

    await waitFor(() => expect(nav.href).toBe("/content?q=zzz"));
    expect(nav.push).not.toHaveBeenCalled();
    await screen.findByText("Nothing matches");
  });

  it("does not clamp on the strength of the previous request's totals while the next one is loading", async () => {
    renderList("/content?type=news");
    await listLoaded();
    // Back to a long result set: the previous (short) result must not be used to clamp this page.
    api.listPosts.mockImplementation(async (params: PostListParams) => {
      await wait(30);
      return pageOf(params, 10);
    });
    nav.push("/content?type=news&page=6");
    await act(async () => {});

    await wait(PAST_DEBOUNCE);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(nav.href).toBe("/content?type=news&page=6");
  });
});

// These two tests come from the list's earlier sorting tests (the toggle fix on main). They now run against the
// router mock above, so besides the request they also check the URL the sort click produced.
describe("ContentListCanvas : sorting", () => {
  it("toggles Title between ascending and descending on repeated clicks", async () => {
    renderList("/content");
    await listLoaded();

    const titleHeader = screen.getByRole("columnheader", { name: /Title/ });
    const titleButton = screen.getByRole("button", { name: /Title/ });

    fireEvent.click(titleButton);
    expect(nav.href).toBe("/content?sort=title&direction=asc");
    await waitFor(() => expect(lastRequest()).toMatchObject({ sort: "title", direction: "asc" }));
    expect(titleHeader.getAttribute("aria-sort")).toBe("ascending");

    fireEvent.click(titleButton);
    expect(nav.href).toBe("/content?sort=title");
    await waitFor(() => expect(lastRequest()).toMatchObject({ sort: "title", direction: "desc" }));
    expect(titleHeader.getAttribute("aria-sort")).toBe("descending");

    fireEvent.click(titleButton);
    expect(nav.href).toBe("/content?sort=title&direction=asc");
    await waitFor(() => expect(lastRequest()).toMatchObject({ sort: "title", direction: "asc" }));
    expect(titleHeader.getAttribute("aria-sort")).toBe("ascending");
    expect(nav.state.history).toHaveLength(4);
  });

  it("keeps Updated toggling and resets to its default when switching back", async () => {
    renderList("/content");
    await listLoaded();

    const updatedButton = screen.getByRole("button", { name: /Updated/ });
    const titleButton = screen.getByRole("button", { name: /Title/ });

    // Initial sort is Updated descending; clicking it toggles to ascending.
    fireEvent.click(updatedButton);
    expect(nav.href).toBe("/content?direction=asc");
    await waitFor(() => expect(lastRequest()).toMatchObject({ sort: "updatedAt", direction: "asc" }));

    fireEvent.click(titleButton);
    expect(nav.href).toBe("/content?sort=title&direction=asc");
    await waitFor(() => expect(lastRequest()).toMatchObject({ sort: "title", direction: "asc" }));

    // Switching back to Updated starts from its default (descending), not a toggle.
    fireEvent.click(updatedButton);
    expect(nav.href).toBe("/content");
    await waitFor(() => expect(lastRequest()).toMatchObject({ sort: "updatedAt", direction: "desc" }));
  });
});
