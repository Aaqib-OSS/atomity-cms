import { describe, expect, it } from "vitest";
import { ApiError } from "@/types/api";
import { MAX_IMAGE_BYTES } from "@/types/media";
import { validateImageFile } from "./upload";

/** `validateImageFile` only reads the name, size and type, so there is no need to allocate megabytes. */
const file = (size: number, name = "photo.png", type = "image/png") => ({ name, size, type }) as File;

function failureOf(candidate: File): ApiError {
  try {
    validateImageFile(candidate);
  } catch (error) {
    return error as ApiError;
  }
  throw new Error("expected the file to be rejected");
}

describe("validateImageFile", () => {
  it("accepts an image exactly at the limit", () => {
    expect(() => validateImageFile(file(MAX_IMAGE_BYTES))).not.toThrow();
  });

  it("rejects an image one byte over the limit and shows it as over", () => {
    // This used to read "photo.png is 10 MB — the limit is 10 MB."
    const failure = failureOf(file(MAX_IMAGE_BYTES + 1));
    expect(failure.code).toBe("FILE_TOO_LARGE");
    expect(failure.status).toBe(413);
    expect(failure.message).toBe("photo.png is 10.1 MB — the limit is 10 MB.");
  });

  it("never shows an oversized image at or below the limit", () => {
    for (const over of [1, 1000, 52_428, 52_429, 104_857, 104_858, 5 * 1024 * 1024]) {
      const shown = Number(/is ([\d.]+) MB/.exec(failureOf(file(MAX_IMAGE_BYTES + over)).message)?.[1]);
      expect(shown).toBeGreaterThan(10);
    }
  });

  it("rejects a file that is not a supported image", () => {
    const failure = failureOf(file(10, "notes.pdf", "application/pdf"));
    expect(failure.code).toBe("UNSUPPORTED_TYPE");
    expect(failure.message).toBe("notes.pdf: only JPEG, PNG, WebP and GIF images are supported.");
  });
});
