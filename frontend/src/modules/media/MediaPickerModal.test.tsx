// @vitest-environment jsdom

import { useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@/types/media";
import { MediaPickerModal } from "./MediaPickerModal";
import { listMedia, uploadMedia } from "./api";

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("./api", () => ({
  listMedia: vi.fn(),
  uploadMedia: vi.fn(),
}));

vi.mock("@/components/ui/Toast", () => ({
  useToast: () => ({
    success: toastSuccess,
    error: toastError,
  }),
}));

const uploadedMedia: Media = {
  id: "media-1",
  url: "https://example.com/image.png",
  originalFilename: "image.png",
  contentType: "image/png",
  sizeBytes: 1024,
  width: 100,
  height: 100,
  altText: "Test image",
  usageCount: 0,
  createdAt: "2026-12-11T00:00:00.000Z",
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

/**
 * Render the picker only while it is open, matching RichTextEditor's usage.
 */
function PickerHarness({
  onSelect,
}: {
  onSelect: (media: Media) => void;
}) {
  const [open, setOpen] = useState(true);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open picker
      </button>

      {open && (
        <MediaPickerModal
          onSelect={onSelect}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function startUpload() {
  const fileInput = document.querySelector(
    'input[type="file"]',
  ) as HTMLInputElement;

  if (!fileInput) {
    throw new Error("File input was not found");
  }

  const file = new File(["image"], "image.png", {
    type: "image/png",
  });

  fireEvent.change(fileInput, {
    target: { files: [file] },
  });
}

describe("MediaPickerModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(listMedia).mockResolvedValue([]);
    vi.mocked(uploadMedia).mockReset();

    vi.spyOn(Element.prototype, "getClientRects").mockImplementation(
      () => [{}] as unknown as DOMRectList,
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("prevents insertion while the selected image is filtered out", async () => {
    const diagram: Media = {
      ...uploadedMedia,
      id: "media-2",
      originalFilename: "diagram.png",
      altText: "Flow diagram",
    };
    const onSelect = vi.fn();
    vi.mocked(listMedia).mockResolvedValue([uploadedMedia, diagram]);

    render(<PickerHarness onSelect={onSelect} />);

    const image = await screen.findByRole("option", { name: /image\.png/ });
    const useImage = screen.getByRole<HTMLButtonElement>("button", { name: "Use image" });
    fireEvent.click(image);
    expect(image.getAttribute("aria-selected")).toBe("true");
    expect(useImage.disabled).toBe(false);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search images" }), {
      target: { value: "  FLOW  " },
    });

    expect(screen.queryByRole("option", { name: /image\.png/ })).toBeNull();
    const visibleImage = screen.getByRole("option", { name: /diagram\.png/ });
    expect(visibleImage.getAttribute("aria-selected")).toBe("false");
    expect(useImage.disabled).toBe(true);
    fireEvent.click(useImage);
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.click(visibleImage);
    expect(visibleImage.getAttribute("aria-selected")).toBe("true");
    expect(useImage.disabled).toBe(false);
    fireEvent.click(useImage);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(diagram);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("disables insertion for zero results and restores the selection when search is cleared", async () => {
    const onSelect = vi.fn();
    vi.mocked(listMedia).mockResolvedValue([uploadedMedia]);

    render(<PickerHarness onSelect={onSelect} />);

    fireEvent.click(await screen.findByRole("option", { name: /image\.png/ }));
    const search = screen.getByRole("searchbox", { name: "Search images" });
    const useImage = screen.getByRole<HTMLButtonElement>("button", { name: "Use image" });

    fireEvent.change(search, { target: { value: "test image" } });
    expect(screen.getByRole("option", { name: /image\.png/ }).getAttribute("aria-selected")).toBe("true");
    expect(useImage.disabled).toBe(false);

    fireEvent.change(search, { target: { value: "missing" } });
    expect(screen.getByText("No images match")).toBeTruthy();
    expect(screen.queryByRole("listbox", { name: "Images" })).toBeNull();
    expect(useImage.disabled).toBe(true);
    fireEvent.click(useImage);
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("option", { name: /image\.png/ }).getAttribute("aria-selected")).toBe("true");
    expect(useImage.disabled).toBe(false);
    fireEvent.click(useImage);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(uploadedMedia);
  });

  it("does not insert an image when cancelled during upload", async () => {
    const pendingUpload = deferred<Media>();
    const onSelect = vi.fn();

    vi.mocked(uploadMedia).mockReturnValue(pendingUpload.promise);

    render(<PickerHarness onSelect={onSelect} />);

    startUpload();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).toBeNull();

    await act(async () => {
      pendingUpload.resolve(uploadedMedia);
      await pendingUpload.promise;
    });

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not insert an image when closed with Escape during upload", async () => {
    const pendingUpload = deferred<Media>();
    const onSelect = vi.fn();

    vi.mocked(uploadMedia).mockReturnValue(pendingUpload.promise);

    render(<PickerHarness onSelect={onSelect} />);

    startUpload();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog")).toBeNull();

    await act(async () => {
      pendingUpload.resolve(uploadedMedia);
      await pendingUpload.promise;
    });

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not let an old upload affect a newly opened picker", async () => {
    const pendingUpload = deferred<Media>();
    const onSelect = vi.fn();

    vi.mocked(uploadMedia).mockReturnValue(pendingUpload.promise);

    render(<PickerHarness onSelect={onSelect} />);

    startUpload();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    fireEvent.click(screen.getByRole("button", { name: "Open picker" }));

    expect(screen.getByRole("dialog")).toBeTruthy();

    await act(async () => {
      pendingUpload.resolve(uploadedMedia);
      await pendingUpload.promise;
    });

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("inserts an image after a successful upload", async () => {
    const onSelect = vi.fn();

    vi.mocked(uploadMedia).mockResolvedValue(uploadedMedia);

    render(<PickerHarness onSelect={onSelect} />);

    startUpload();

    await waitFor(() => {
      expect(onSelect).toHaveBeenCalledWith(uploadedMedia);
    });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(toastSuccess).toHaveBeenCalledWith("Uploaded image.png.");
  });

  it("shows an upload error and enables the Upload button again", async () => {
    const onSelect = vi.fn();

    vi.mocked(uploadMedia).mockRejectedValue(
      new Error("Upload failed"),
    );

    render(<PickerHarness onSelect={onSelect} />);

    startUpload();

    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith("Upload failed");
    });

    expect(
      screen.getByRole("button", { name: /upload new/i }).hasAttribute(
        "disabled",
      ),
    ).toBe(false);

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
