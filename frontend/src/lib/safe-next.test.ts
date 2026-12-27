import { afterEach, describe, expect, it, vi } from "vitest";
import { safeNext } from "./safe-next";

const bases = ["http://localhost:3000", "https://cms.example.test"];

describe("safeNext", () => {
  it.each([undefined, ""])("uses /content for missing or empty input (%j)", (value) => {
    expect(safeNext(value)).toBe("/content");
  });

  it.each([
    "//example.com", "///example.com", "https://example.com", "http://example.com", "javascript:alert(1)",
    "/\\example.com", "/\\\texample.com", "/\\\nexample.com", "/\t/example.com", "/\n/example.com",
    "/.//example.com", "/..//example.com", "/a/..//example.com", "/%2e//example.com", "/%2E//example.com",
    "/%2e%2e//example.com", "/a/%2e%2e//example.com", "/\\\\/example.com", "/\r/example.com", "/\\\\@example.com",
  ])("falls back for unsafe input %j", (input) => {
    const result = safeNext(input);
    expect(result).toBe("/content");
    for (const base of bases) expect(new URL(result, base).origin).toBe(new URL(base).origin);
  });

  it.each(["/content", "/content/articles", "/content?category=news", "/content#latest", "/content?category=news#latest"])(
    "preserves safe in-app path %j", (input) => {
      const result = safeNext(input);
      expect(result).toBe(input);
      for (const base of bases) expect(new URL(result, base).origin).toBe(new URL(base).origin);
    },
  );

  it("returns the fallback when URL construction throws", () => {
    const NativeURL = globalThis.URL;
    vi.stubGlobal("URL", class extends NativeURL {
      constructor(...args: ConstructorParameters<typeof NativeURL>) {
        if (String(args[0]).startsWith("/")) throw new TypeError("malformed URL");
        super(...args);
      }
    });
    try {
      expect(safeNext("/content/articles")).toBe("/content");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each(["//", "///", "//[", "//[::1", "//a:b", "//:", "//a:99999", "//%", "//\u0000", "//ex ample.com"])(
    "falls back without throwing when the URL parser rejects %j", (input) => {
      expect(() => new URL(input, "http://localhost")).toThrow();
      expect(() => safeNext(input)).not.toThrow();
      expect(safeNext(input)).toBe("/content");
    },
  );

  it.each([
    { value: null }, { value: 5 }, { value: true }, { value: ["/content"] }, { value: ["//example.com"] },
    { value: {} }, { value: { startsWith: () => true } }, { value: () => "/content" },
  ])("falls back without throwing for a non-string value (%o)", ({ value }) => {
    expect(() => safeNext(value as unknown as string)).not.toThrow();
    expect(safeNext(value as unknown as string)).toBe("/content");
  });

  it.each(["/%", "/%zz", "/a\u0000b", "/\uD800", "/?x=%", "/#%"]) ("keeps %j on the site", (input) => {
    const result = safeNext(input);
    expect(result.startsWith("/") && !result.startsWith("//")).toBe(true);
    for (const base of bases) expect(new URL(result, base).origin).toBe(new URL(base).origin);
  });

  it.each(["/content?status=DRAFT&q=intern", "/content/abc-123?tab=seo", "/content/new?type=news", "/media", "/content?q=a%20b&sort=title&dir=desc&page=2"])(
    "returns the path from a trusted login flow unchanged: %j", (input) => {
      expect(safeNext(input)).toBe(input);
    },
  );
});

afterEach(() => vi.unstubAllGlobals());
