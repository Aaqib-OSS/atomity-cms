// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Media } from "@/types/media";
import { deleteMedia, listMedia, updateMediaAlt, uploadMedia } from "./api";
import { MediaLibraryCanvas } from "./MediaLibraryCanvas";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/components/ui/Toast", () => ({ useToast: () => toast }));
vi.mock("./api", () => ({ deleteMedia: vi.fn(), listMedia: vi.fn(), updateMediaAlt: vi.fn(), uploadMedia: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function deferredUpload(filename: string) {
  const file = new File([filename], filename, { type: "image/png" });
  const { promise, resolve, reject } = Promise.withResolvers<Media>();
  const image: Media = {
    id: filename,
    url: `/media/${filename}`,
    originalFilename: file.name,
    contentType: file.type,
    sizeBytes: file.size,
    width: 1,
    height: 1,
    altText: "",
    usageCount: 0,
    createdAt: "2026-12-10T00:00:00Z",
  };
  return { file, promise, succeed: () => resolve(image), reject };
}

it("counts overlapping uploads through out-of-order completion and returns to zero", async () => {
  const first = deferredUpload("first.png");
  const queued = deferredUpload("queued.png");
  const laterBatch = deferredUpload("later-batch.png");
  const nextBatch = deferredUpload("next-batch.png");

  vi.mocked(listMedia).mockResolvedValue([]);
  vi.mocked(uploadMedia)
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(laterBatch.promise)
    .mockReturnValueOnce(queued.promise)
    .mockReturnValueOnce(nextBatch.promise);

  const { findByText, getByRole } = render(<MediaLibraryCanvas />);
  await findByText("No images yet");
  const uploadButton = getByRole("button", { name: "Upload" });
  const mediaHeading = getByRole("heading", { name: "Media" });
  const dropFiles = (...files: File[]) => fireEvent.drop(mediaHeading, { dataTransfer: { files } });
  const expectUploading = (count: number) => {
    expect(getByRole("button", { name: `Uploading ${count}…` })).toBe(uploadButton);
    expect(uploadButton).toHaveProperty("disabled", true);
  };

  dropFiles(first.file, queued.file);
  expect(uploadMedia).toHaveBeenCalledExactlyOnceWith(first.file);
  expectUploading(2);

  dropFiles(laterBatch.file);
  expect(uploadMedia).toHaveBeenNthCalledWith(2, laterBatch.file);
  expectUploading(3);

  await act(async () => {
    laterBatch.succeed();
  });
  expect(uploadMedia).toHaveBeenCalledTimes(2);
  expectUploading(2);

  await act(async () => {
    first.reject(new Error("Could not upload first.png"));
  });
  expect(toast.error).toHaveBeenCalledWith("Could not upload first.png");
  expect(uploadMedia).toHaveBeenNthCalledWith(3, queued.file);
  expectUploading(1);

  await act(async () => {
    queued.succeed();
  });
  expect(toast.success).toHaveBeenCalledTimes(2);
  expect(getByRole("button", { name: "Upload" })).toBe(uploadButton);
  expect(uploadButton).toHaveProperty("disabled", false);

  dropFiles(nextBatch.file);
  expect(uploadMedia).toHaveBeenNthCalledWith(4, nextBatch.file);
  expectUploading(1);

  await act(async () => {
    nextBatch.succeed();
  });
  expect(getByRole("button", { name: "Upload" })).toBe(uploadButton);
  expect(uploadButton).toHaveProperty("disabled", false);
});

const existingImage: Media = {
  id: "sample-image",
  url: "/media/sample.png",
  originalFilename: "sample.png",
  contentType: "image/png",
  sizeBytes: 68,
  width: 1,
  height: 1,
  altText: "Original description",
  usageCount: 0,
  createdAt: "2026-12-10T00:00:00Z",
};

async function openImageDetails() {
  vi.mocked(listMedia).mockResolvedValue([existingImage]);
  vi.mocked(updateMediaAlt).mockImplementation(async (_id, altText) => ({ ...existingImage, altText }));
  const view = render(<MediaLibraryCanvas />);
  fireEvent.click(await view.findByRole("button", { name: /sample\.png/ }));
  return {
    ...view,
    altText: view.getByRole("textbox", { name: "Alt text" }),
    save: view.getByRole("button", { name: "Save" }),
  };
}

it("locks alt text while saving, ignores a second click and refreshes on success", async () => {
  const { altText, save, getByRole, queryByRole } = await openImageDetails();
  const pending = Promise.withResolvers<Media>();
  vi.mocked(updateMediaAlt).mockReturnValueOnce(pending.promise);
  const updated = { ...existingImage, altText: "Gold circle" };
  vi.mocked(listMedia).mockResolvedValue([updated]);

  fireEvent.change(altText, { target: { value: updated.altText } });
  fireEvent.click(save);
  expect(altText).toHaveProperty("readOnly", true);
  expect(altText).toHaveProperty("disabled", false);
  expect(altText).toHaveProperty("value", updated.altText);
  expect(getByRole("status").textContent).toBe("Saving alt text… Editing is temporarily locked.");
  expect(save).toHaveProperty("disabled", true);
  fireEvent.click(save);
  expect(updateMediaAlt).toHaveBeenCalledExactlyOnceWith(existingImage.id, updated.altText);
  expect(listMedia).toHaveBeenCalledTimes(1);
  expect(toast.success).not.toHaveBeenCalled();

  await act(async () => pending.resolve(updated));
  expect(toast.success).toHaveBeenCalledExactlyOnceWith("Alt text saved.");
  expect(listMedia).toHaveBeenCalledTimes(2);
  expect(queryByRole("dialog")).toBeNull();
  fireEvent.click(getByRole("button", { name: /sample\.png/ }));
  expect(getByRole("textbox", { name: "Alt text" })).toHaveProperty("value", updated.altText);
});

it("keeps the draft editable after failure and saves the revised text on retry", async () => {
  const { altText, save, getByRole, queryByRole } = await openImageDetails();
  const pending = Promise.withResolvers<Media>();
  vi.mocked(updateMediaAlt).mockReturnValueOnce(pending.promise);
  fireEvent.change(altText, { target: { value: "Draft" } });
  fireEvent.click(save);
  expect(getByRole("status").textContent).toContain("Saving alt text");

  await act(async () => pending.reject(new Error("Save failed")));
  expect(toast.error).toHaveBeenCalledExactlyOnceWith("Save failed");
  expect(getByRole("status").textContent).toBe("");
  expect(altText).toHaveProperty("readOnly", false);
  expect(altText).toHaveProperty("value", "Draft");
  expect(save).toHaveProperty("disabled", false);
  expect(listMedia).toHaveBeenCalledTimes(1);

  fireEvent.change(altText, { target: { value: "Revised" } });
  fireEvent.click(save);
  await waitFor(() => expect(queryByRole("dialog")).toBeNull());
  expect(updateMediaAlt).toHaveBeenNthCalledWith(2, existingImage.id, "Revised");
  expect(toast.success).toHaveBeenCalledTimes(1);
});

it("rechecks unchanged and over-limit alt text after a pending save fails", async () => {
  const { altText, save, getByRole, queryByRole } = await openImageDetails();
  const pending = Promise.withResolvers<Media>();
  vi.mocked(updateMediaAlt).mockReturnValueOnce(pending.promise);
  fireEvent.change(altText, { target: { value: "Draft" } });
  fireEvent.click(save);
  expect(altText).toHaveProperty("readOnly", true);
  expect(save).toHaveProperty("disabled", true);

  await act(async () => pending.reject(new Error("Save failed")));
  expect(altText).toHaveProperty("readOnly", false);
  expect(save).toHaveProperty("disabled", false);

  fireEvent.change(altText, { target: { value: existingImage.altText } });
  expect(save).toHaveProperty("disabled", true);
  fireEvent.click(save);

  const limit = "a".repeat(300);
  fireEvent.change(altText, { target: { value: limit + " " } });
  expect(getByRole("alert").textContent).toBe("Alt text must be at most 300 characters.");
  expect(altText.getAttribute("aria-invalid")).toBe("true");
  expect(save).toHaveProperty("disabled", true);
  fireEvent.click(save);
  expect(updateMediaAlt).toHaveBeenCalledExactlyOnceWith(existingImage.id, "Draft");

  fireEvent.change(altText, { target: { value: limit } });
  expect(queryByRole("alert")).toBeNull();
  expect(altText.getAttribute("aria-invalid")).toBe("false");
  expect(save).toHaveProperty("disabled", false);
  fireEvent.click(save);
  await waitFor(() => expect(queryByRole("dialog")).toBeNull());
  expect(updateMediaAlt).toHaveBeenNthCalledWith(2, existingImage.id, limit);
});

it("blocks over-limit alt text before trimming and saves exactly 300 characters", async () => {
  const { altText, save, getByText, getByRole, queryByRole } = await openImageDetails();
  expect(save).toHaveProperty("disabled", true);

  const validText = "a".repeat(300);
  const invalidText = `${validText} `;
  fireEvent.change(altText, { target: { value: invalidText } });
  expect(altText).toHaveProperty("value", invalidText);
  expect(getByText("301/300")).toBeTruthy();
  expect(save).toHaveProperty("disabled", true);
  expect(altText.getAttribute("aria-invalid")).toBe("true");
  expect(getByRole("alert").textContent).toBe("Alt text must be at most 300 characters.");
  fireEvent.click(save);
  expect(updateMediaAlt).not.toHaveBeenCalled();

  fireEvent.change(altText, { target: { value: validText } });
  expect(getByText("300/300")).toBeTruthy();
  expect(altText.getAttribute("aria-invalid")).toBe("false");
  expect(queryByRole("alert")).toBeNull();
  expect(save).toHaveProperty("disabled", false);
  fireEvent.click(save);
  expect(updateMediaAlt).toHaveBeenCalledExactlyOnceWith(existingImage.id, validText);
  await waitFor(() => expect(queryByRole("dialog")).toBeNull());
});

it("allows saving an empty alt text value when clearing a description", async () => {
  const { altText, save, queryByRole } = await openImageDetails();
  fireEvent.change(altText, { target: { value: "" } });
  expect(save).toHaveProperty("disabled", false);
  fireEvent.click(save);
  expect(updateMediaAlt).toHaveBeenCalledExactlyOnceWith(existingImage.id, "");
  await waitFor(() => expect(queryByRole("dialog")).toBeNull());
});

// ── Unsaved alt text close guard (Issue #107) ───────────────────────────────

type ClosePath = "footer-close" | "header-x" | "escape" | "backdrop";

const CLOSE_PATHS: ClosePath[] = ["footer-close", "header-x", "escape", "backdrop"];

function triggerDialogClose(dialog: HTMLElement, path: ClosePath) {
  if (path === "footer-close") {
    const closeButtons = Array.from(dialog.querySelectorAll<HTMLButtonElement>("button")).filter(
      (btn) => btn.textContent?.trim() === "Close",
    );
    fireEvent.click(closeButtons[0]!);
    return;
  }
  if (path === "header-x") {
    const xButton = dialog.querySelector<HTMLButtonElement>('button[aria-label="Close"]');
    fireEvent.click(xButton!);
    return;
  }
  if (path === "escape") {
    fireEvent.keyDown(document, { key: "Escape" });
    return;
  }
  const backdrop = dialog.parentElement!;
  fireEvent.mouseDown(backdrop);
}

it.each(CLOSE_PATHS)("prompts before closing via %s when alt text is modified", async (path) => {
  const { altText, getByRole } = await openImageDetails();
  const detailsDialog = getByRole("dialog", { name: "Image details" });

  fireEvent.change(altText, { target: { value: "Unsaved edit" } });
  triggerDialogClose(detailsDialog, path);

  expect(getByRole("dialog", { name: "Image details" })).toBeTruthy();
  expect(getByRole("dialog", { name: "Discard unsaved changes?" })).toBeTruthy();
  expect(updateMediaAlt).not.toHaveBeenCalled();
});

it.each(["cancel", "escape", "backdrop"] as const)(
  "keeps Image details and edited alt text open when dismissing the discard prompt via %s",
  async (dismissVia) => {
    const { altText, getByRole, queryByRole } = await openImageDetails();
    const detailsDialog = getByRole("dialog", { name: "Image details" });

    fireEvent.change(altText, { target: { value: "Keep editing me" } });
    triggerDialogClose(detailsDialog, "footer-close");

    const confirmDialog = getByRole("dialog", { name: "Discard unsaved changes?" });
    if (dismissVia === "cancel") {
      fireEvent.click(getByRole("button", { name: "Cancel" }));
    } else if (dismissVia === "escape") {
      fireEvent.keyDown(document, { key: "Escape" });
    } else {
      fireEvent.mouseDown(confirmDialog.parentElement!);
    }

    expect(queryByRole("dialog", { name: "Discard unsaved changes?" })).toBeNull();
    expect(getByRole("dialog", { name: "Image details" })).toBeTruthy();
    expect(getByRole("textbox", { name: "Alt text" })).toHaveProperty("value", "Keep editing me");
    expect(detailsDialog.contains(document.activeElement)).toBe(true);
    expect(updateMediaAlt).not.toHaveBeenCalled();
  },
);

it("discards unsaved alt text on confirm and shows the original value when reopened", async () => {
  const { altText, getByRole, queryByRole } = await openImageDetails();
  const detailsDialog = getByRole("dialog", { name: "Image details" });

  fireEvent.change(altText, { target: { value: "Will be discarded" } });
  triggerDialogClose(detailsDialog, "footer-close");
  fireEvent.click(getByRole("button", { name: "Discard changes" }));

  await waitFor(() => expect(queryByRole("dialog")).toBeNull());
  expect(updateMediaAlt).not.toHaveBeenCalled();

  fireEvent.click(getByRole("button", { name: /sample\.png/ }));
  expect(getByRole("textbox", { name: "Alt text" })).toHaveProperty("value", existingImage.altText);
});

it("prompts before closing when alt text is over the 300-character limit", async () => {
  const { altText, getByRole } = await openImageDetails();
  const detailsDialog = getByRole("dialog", { name: "Image details" });

  fireEvent.change(altText, { target: { value: "a".repeat(301) } });
  triggerDialogClose(detailsDialog, "escape");

  expect(getByRole("dialog", { name: "Image details" })).toBeTruthy();
  expect(getByRole("dialog", { name: "Discard unsaved changes?" })).toBeTruthy();
});

it.each(CLOSE_PATHS)("ignores closing via %s while an alt text save is in flight", async (path) => {
  const { altText, save, getByRole, queryByRole } = await openImageDetails();
  const detailsDialog = getByRole("dialog", { name: "Image details" });
  const pending = Promise.withResolvers<Media>();
  vi.mocked(updateMediaAlt).mockReturnValueOnce(pending.promise);

  fireEvent.change(altText, { target: { value: "Saving text" } });
  fireEvent.click(save);

  const footerClose = Array.from(detailsDialog.querySelectorAll<HTMLButtonElement>("button")).find(
    (btn) => btn.textContent?.trim() === "Close",
  )!;
  expect(footerClose.disabled).toBe(true);

  triggerDialogClose(detailsDialog, path);
  expect(getByRole("dialog", { name: "Image details" })).toBeTruthy();
  expect(queryByRole("dialog", { name: "Discard unsaved changes?" })).toBeNull();

  await act(async () => pending.resolve({ ...existingImage, altText: "Saving text" }));
  expect(queryByRole("dialog")).toBeNull();
});

it("still guards closing after a failed save while keeping the edited draft", async () => {
  const { altText, save, getByRole } = await openImageDetails();
  const detailsDialog = getByRole("dialog", { name: "Image details" });
  const pending = Promise.withResolvers<Media>();
  vi.mocked(updateMediaAlt).mockReturnValueOnce(pending.promise);

  fireEvent.change(altText, { target: { value: "Unsaved after failure" } });
  fireEvent.click(save);
  await act(async () => pending.reject(new Error("Save failed")));

  expect(getByRole("textbox", { name: "Alt text" })).toHaveProperty("value", "Unsaved after failure");
  triggerDialogClose(detailsDialog, "header-x");
  expect(getByRole("dialog", { name: "Image details" })).toBeTruthy();
  expect(getByRole("dialog", { name: "Discard unsaved changes?" })).toBeTruthy();
});

it.each(CLOSE_PATHS)("closes immediately via %s when alt text is unchanged", async (path) => {
  const { getByRole, queryByRole } = await openImageDetails();
  const detailsDialog = getByRole("dialog", { name: "Image details" });

  triggerDialogClose(detailsDialog, path);
  expect(queryByRole("dialog")).toBeNull();
});

it("closes immediately without prompting when edited alt text is reverted to original", async () => {
  const { altText, getByRole, queryByRole } = await openImageDetails();
  const detailsDialog = getByRole("dialog", { name: "Image details" });

  fireEvent.change(altText, { target: { value: "Temporary edit" } });
  fireEvent.change(altText, { target: { value: existingImage.altText } });
  triggerDialogClose(detailsDialog, "footer-close");

  expect(queryByRole("dialog")).toBeNull();
});

it("closes immediately after a successful delete even when alt text was edited", async () => {
  vi.mocked(deleteMedia).mockResolvedValueOnce(undefined);
  const { altText, getByRole, queryByRole } = await openImageDetails();

  fireEvent.change(altText, { target: { value: "Edited before delete" } });
  fireEvent.click(getByRole("button", { name: "Delete" }));
  const confirmDialog = getByRole("dialog", { name: "Delete this image?" });
  const confirmDeleteBtn = Array.from(confirmDialog.querySelectorAll<HTMLButtonElement>("button")).find(
    (btn) => btn.textContent?.trim() === "Delete",
  )!;
  fireEvent.click(confirmDeleteBtn);

  await waitFor(() => expect(queryByRole("dialog")).toBeNull());
  expect(deleteMedia).toHaveBeenCalledExactlyOnceWith(existingImage.id);
  expect(updateMediaAlt).not.toHaveBeenCalled();
});

it("keeps Image details and edited alt text open if deleting fails", async () => {
  vi.mocked(deleteMedia).mockRejectedValueOnce(new Error("Delete failed"));
  const { altText, getByRole } = await openImageDetails();

  fireEvent.change(altText, { target: { value: "Edited before failed delete" } });
  fireEvent.click(getByRole("button", { name: "Delete" }));
  const confirmDialog = getByRole("dialog", { name: "Delete this image?" });
  const confirmDeleteBtn = Array.from(confirmDialog.querySelectorAll<HTMLButtonElement>("button")).find(
    (btn) => btn.textContent?.trim() === "Delete",
  )!;
  fireEvent.click(confirmDeleteBtn);

  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Delete failed"));
  expect(getByRole("dialog", { name: "Image details" })).toBeTruthy();
  expect(getByRole("textbox", { name: "Alt text" })).toHaveProperty("value", "Edited before failed delete");
});
