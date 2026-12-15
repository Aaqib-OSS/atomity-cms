// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Media } from "@/types/media";
import { listMedia, updateMediaAlt, uploadMedia } from "./api";
import { MediaLibraryCanvas } from "./MediaLibraryCanvas";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/components/ui/Toast", () => ({ useToast: () => toast }));
vi.mock("./api", () => ({ listMedia: vi.fn(), updateMediaAlt: vi.fn(), uploadMedia: vi.fn() }));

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
