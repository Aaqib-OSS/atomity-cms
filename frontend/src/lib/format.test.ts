import { describe, expect, it } from "vitest";
import { formatBytes } from "./format";

const KB = 1024;
const MB = 1024 * 1024;
const LIMIT = 10 * MB;

/** Reads "10.1 MB", "1023 KB" or "512 B" back into a number of bytes. */
function bytesOf(text: string): number {
  const [value, unit] = text.split(" ");
  return Number(value) * (unit === "MB" ? MB : unit === "KB" ? KB : 1);
}

describe("formatBytes", () => {
  it("writes small sizes in bytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1023)).toBe("1023 B");
  });

  it("writes mid-sized files in whole kilobytes", () => {
    expect(formatBytes(KB)).toBe("1 KB");
    expect(formatBytes(340 * KB)).toBe("340 KB");
    expect(formatBytes(1023 * KB)).toBe("1023 KB");
  });

  it("writes larger files in megabytes with one decimal, without a trailing .0", () => {
    expect(formatBytes(MB)).toBe("1 MB");
    expect(formatBytes(1.5 * MB)).toBe("1.5 MB");
    expect(formatBytes(2.5 * MB)).toBe("2.5 MB");
    expect(formatBytes(LIMIT)).toBe("10 MB");
  });

  it("switches to megabytes when the kilobytes would round up to 1024", () => {
    expect(formatBytes(MB - 1)).toBe("1 MB");
    expect(formatBytes(1023.5 * KB)).toBe("1 MB");
    expect(formatBytes(1023.4 * KB)).toBe("1023 KB");
  });

  it("keeps showing the limit as 10 MB, and a file just over it the same way by default", () => {
    expect(formatBytes(LIMIT)).toBe("10 MB");
    expect(formatBytes(LIMIT + 1)).toBe("10 MB");
  });

  describe("rounding up", () => {
    it("leaves an exact size alone", () => {
      expect(formatBytes(512, "up")).toBe("512 B");
      expect(formatBytes(2 * KB, "up")).toBe("2 KB");
      expect(formatBytes(MB, "up")).toBe("1 MB");
      expect(formatBytes(2.5 * MB, "up")).toBe("2.5 MB");
      expect(formatBytes(LIMIT, "up")).toBe("10 MB");
    });

    it("never reports less than the real size", () => {
      expect(formatBytes(KB + 1, "up")).toBe("2 KB");
      expect(formatBytes(MB + 1, "up")).toBe("1.1 MB");
      expect(formatBytes(LIMIT + 1, "up")).toBe("10.1 MB");
    });

    it("rolls over from kilobytes to megabytes at the boundary", () => {
      expect(formatBytes(1023 * KB, "up")).toBe("1023 KB");
      expect(formatBytes(1023 * KB + 1, "up")).toBe("1 MB");
      expect(formatBytes(MB - 1, "up")).toBe("1 MB");
    });

    it("shows a file over the limit above the limit, at every size just past it", () => {
      // Covers the whole stretch that "nearest" shows as "10 MB" (up to 0.05 MB over), and then some.
      const shownAtOrBelowTheLimit: number[] = [];
      for (let size = LIMIT + 1; size <= LIMIT + 120_000; size++) {
        if (bytesOf(formatBytes(size, "up")) <= LIMIT) shownAtOrBelowTheLimit.push(size);
      }
      expect(shownAtOrBelowTheLimit.slice(0, 3)).toEqual([]);
    });

    it("never reports less than the real size, across the range", () => {
      const shownBelowTheRealSize: number[] = [];
      for (let size = 1; size <= 3 * MB; size += 997) {
        if (bytesOf(formatBytes(size, "up")) < size) shownBelowTheRealSize.push(size);
      }
      expect(shownBelowTheRealSize.slice(0, 3)).toEqual([]);
    });
  });
});
