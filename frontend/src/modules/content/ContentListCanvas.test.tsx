// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContentListCanvas } from "./ContentListCanvas";

const api = vi.hoisted(() => ({
  getContentTypes: vi.fn(),
  listPosts: vi.fn(),
}));

vi.mock("./api", () => api);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const page = {
  items: [
    {
      id: "1",
      type: "news",
      title: "Alpha",
      slug: "alpha",
      excerpt: "",
      status: "PUBLISHED",
      publishedAt: null,
      updatedAt: "2026-12-01T00:00:00Z",
    },
    {
      id: "2",
      type: "news",
      title: "Beta",
      slug: "beta",
      excerpt: "",
      status: "PUBLISHED",
      publishedAt: null,
      updatedAt: "2026-12-02T00:00:00Z",
    },
  ],
  meta: { page: 0, size: 10, totalElements: 2, totalPages: 1 },
};

beforeEach(() => {
  vi.resetAllMocks();
  api.getContentTypes.mockResolvedValue([{ key: "news", displayName: "News" }]);
  api.listPosts.mockResolvedValue(page);
});

afterEach(() => cleanup());

describe("ContentListCanvas sorting", () => {
  it("toggles Title between ascending and descending on repeated clicks", async () => {
    render(<ContentListCanvas />);
    await screen.findByText("Alpha");

    const titleHeader = screen.getByRole("columnheader", { name: /Title/ });
    const titleButton = screen.getByRole("button", { name: /Title/ });

    fireEvent.click(titleButton);
    await waitFor(() =>
      expect(api.listPosts).toHaveBeenLastCalledWith(expect.objectContaining({ sort: "title", direction: "asc" })),
    );
    expect(titleHeader.getAttribute("aria-sort")).toBe("ascending");

    fireEvent.click(titleButton);
    await waitFor(() =>
      expect(api.listPosts).toHaveBeenLastCalledWith(expect.objectContaining({ sort: "title", direction: "desc" })),
    );
    expect(titleHeader.getAttribute("aria-sort")).toBe("descending");

    fireEvent.click(titleButton);
    await waitFor(() =>
      expect(api.listPosts).toHaveBeenLastCalledWith(expect.objectContaining({ sort: "title", direction: "asc" })),
    );
    expect(titleHeader.getAttribute("aria-sort")).toBe("ascending");
  });

  it("keeps Updated toggling and resets to its default when switching back", async () => {
    render(<ContentListCanvas />);
    await screen.findByText("Alpha");

    const updatedButton = screen.getByRole("button", { name: /Updated/ });
    const titleButton = screen.getByRole("button", { name: /Title/ });

    // Initial sort is Updated descending; clicking it toggles to ascending.
    fireEvent.click(updatedButton);
    await waitFor(() =>
      expect(api.listPosts).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: "updatedAt", direction: "asc" }),
      ),
    );

    fireEvent.click(titleButton);
    await waitFor(() =>
      expect(api.listPosts).toHaveBeenLastCalledWith(expect.objectContaining({ sort: "title", direction: "asc" })),
    );

    // Switching back to Updated starts from its default (descending), not a toggle.
    fireEvent.click(updatedButton);
    await waitFor(() =>
      expect(api.listPosts).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: "updatedAt", direction: "desc" }),
      ),
    );
  });
});
