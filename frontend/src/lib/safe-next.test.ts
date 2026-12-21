import { afterEach, describe, expect, it, vi } from "vitest";
import { safeNext } from "./safe-next";

const bases = ["http://localhost:3000", "https://cms.example.test"];

describe("safeNext", () => {
  it.each([undefined, ""]) ("uses /content for missing or empty input (%j)", (value) => {
    expect(safeNext(value)).toBe("/content");
  });

  it.each([
    "//example.com",
    "///example.com",
    "https://example.com",
    "http://example.com",
    "javascript:alert(1)",
    "/\\example.com",
    "/\\\texample.com",
    "/\\\nexample.com",
    "/\t/example.com",
    "/\n/example.com",
    "/.//example.com",
    "/..//example.com",
    "/a/..//example.com",
    "/%2e//example.com",
    "/%2E//example.com",
  ])("falls back for unsafe input %j", (input) => {
    const result = safeNext(input);
    expect(result).toBe("/content");
    for (const base of bases) expect(new URL(result, base).origin).toBe(new URL(base).origin);
  });

  it.each([
    "/content",
    "/content/articles",
    "/content?category=news",
    "/content#latest",
    "/content?category=news#latest",
  ])("preserves safe in-app path %j", (input) => {
    const result = safeNext(input);
    expect(result).toBe(input);
    for (const base of bases) expect(new URL(result, base).origin).toBe(new URL(base).origin);
  });

  it("returns the fallback when URL construction throws", () => {
    const NativeURL = globalThis.URL;
    vi.stubGlobal("URL", class extends NativeURL {
      constructor(...args: ConstructorParameters<typeof NativeURL>) {
        if (String(args[0]).startsWith("/")) throw new TypeError("malformed URL");
        super(...args);
      }
    });
    try {
      expect(safeNext("/content")).toBe("/content");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

afterEach(() => vi.unstubAllGlobals());
