// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Media } from "@/types/media";
import { listMedia, uploadMedia } from "./api";
import { MediaLibraryCanvas } from "./MediaLibraryCanvas";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/components/ui/Toast", () => ({ useToast: () => toast }));
vi.mock("./api", () => ({ listMedia: vi.fn(), uploadMedia: vi.fn() }));

afterEach(cleanup);

it("keeps Upload disabled until both dropped batches finish, including a failed upload", async () => {
  const firstUpload = Promise.withResolvers<Media>();
  const secondUpload = Promise.withResolvers<Media>();
  const firstFile = new File(["first"], "first.png", { type: "image/png" });
  const secondFile = new File(["second"], "second.png", { type: "image/png" });
  const image: Media = {
    id: "second",
    url: "/media/second.png",
    originalFilename: secondFile.name,
    contentType: secondFile.type,
    sizeBytes: secondFile.size,
    width: 1,
    height: 1,
    altText: "",
    usageCount: 0,
    createdAt: "2026-12-10T00:00:00Z",
  };

  vi.mocked(listMedia).mockResolvedValue([]);
  vi.mocked(uploadMedia)
    .mockReturnValueOnce(firstUpload.promise)
    .mockReturnValueOnce(secondUpload.promise);

  const { findByText, getByRole } = render(<MediaLibraryCanvas />);
  await findByText("No images yet");
  const uploadButton = getByRole("button", { name: "Upload" });
  const mediaHeading = getByRole("heading", { name: "Media" });

  fireEvent.drop(mediaHeading, { dataTransfer: { files: [firstFile] } });
  fireEvent.drop(mediaHeading, { dataTransfer: { files: [secondFile] } });

  expect(uploadMedia).toHaveBeenNthCalledWith(1, firstFile);
  expect(uploadMedia).toHaveBeenNthCalledWith(2, secondFile);
  expect(getByRole("button", { name: "Uploading 2…" })).toBe(uploadButton);
  expect(uploadButton).toHaveProperty("disabled", true);

  await act(async () => {
    firstUpload.reject(new Error("Could not upload first.png"));
  });

  expect(toast.error).toHaveBeenCalledWith("Could not upload first.png");
  expect(getByRole("button", { name: "Uploading 1…" })).toBe(uploadButton);
  expect(uploadButton).toHaveProperty("disabled", true);

  await act(async () => {
    secondUpload.resolve(image);
  });

  expect(toast.success).toHaveBeenCalledWith("Uploaded 1 image.");
  expect(getByRole("button", { name: "Upload" })).toBe(uploadButton);
  expect(uploadButton).toHaveProperty("disabled", false);
});
