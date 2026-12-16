import { describe, expect, it } from "vitest";
import { buildListHref, DEFAULT_LIST_QUERY, editorHref, parseListQuery, sanitizeReturnTo, type ListQuery } from "./listParams";

const parse = (search: string) => parseListQuery(new URLSearchParams(search));

describe("parseListQuery", () => {
  it("gives the defaults for an empty URL", () => {
    expect(parse("")).toEqual(DEFAULT_LIST_QUERY);
  });

  it("reads every parameter, with the page shown one-based in the URL and zero-based in the query", () => {
    expect(parse("type=news&status=DRAFT&q=audit&sort=title&direction=asc&page=3")).toEqual({
      type: "news",
      status: "DRAFT",
      q: "audit",
      sort: { key: "title", direction: "asc" },
      page: 2,
    });
  });

  it("falls back to the defaults for unknown or malformed values", () => {
    expect(parse("status=NOPE&sort=bogus&direction=sideways&type=a%20b%2Fc&page=abc")).toEqual(DEFAULT_LIST_QUERY);
  });

  it.each(["0", "-1", "1.5", "", "1e3", " 2", "9999999999"])("treats page=%j as the first page", (page) => {
    expect(parse(`page=${encodeURIComponent(page)}`).page).toBe(0);
  });

  it("trims the search text and ignores a blank one", () => {
    expect(parse("q=%20%20audit%20%20").q).toBe("audit");
    expect(parse("q=%20%20").q).toBe("");
  });

  it("caps an absurdly long search", () => {
    expect(parse(`q=${"a".repeat(500)}`).q).toHaveLength(200);
  });

  it("keeps a direction on its own and a repeated parameter resolves to the first value", () => {
    expect(parse("direction=asc").sort).toEqual({ key: "updatedAt", direction: "asc" });
    expect(parse("status=PUBLISHED&status=DRAFT").status).toBe("PUBLISHED");
  });
});

describe("buildListHref", () => {
  it("is plain /content for the defaults", () => {
    expect(buildListHref(DEFAULT_LIST_QUERY)).toBe("/content");
  });

  it("leaves default values out and shows the page one-based", () => {
    const query: ListQuery = { ...DEFAULT_LIST_QUERY, type: "news", status: "DRAFT", q: "audit", page: 1 };
    expect(buildListHref(query)).toBe("/content?type=news&status=DRAFT&q=audit&page=2");
  });

  it("writes a non-default sort, and only the part that differs", () => {
    expect(buildListHref({ ...DEFAULT_LIST_QUERY, sort: { key: "title", direction: "asc" } })).toBe("/content?sort=title&direction=asc");
    expect(buildListHref({ ...DEFAULT_LIST_QUERY, sort: { key: "title", direction: "desc" } })).toBe("/content?sort=title");
    expect(buildListHref({ ...DEFAULT_LIST_QUERY, sort: { key: "updatedAt", direction: "asc" } })).toBe("/content?direction=asc");
  });

  it("trims the search text and encodes special characters", () => {
    expect(buildListHref({ ...DEFAULT_LIST_QUERY, q: "  a&b=c #1 " })).toBe("/content?q=a%26b%3Dc+%231");
  });

  it("round-trips through parseListQuery", () => {
    const query: ListQuery = {
      type: "career",
      status: "ARCHIVED",
      q: "ünïcode & more",
      sort: { key: "title", direction: "asc" },
      page: 4,
    };
    const href = buildListHref(query);
    expect(parse(href.split("?")[1])).toEqual(query);
  });
});

describe("sanitizeReturnTo", () => {
  it("accepts the plain list and list URLs, and returns them in canonical form", () => {
    expect(sanitizeReturnTo("/content")).toBe("/content");
    expect(sanitizeReturnTo("/content?type=news&page=2")).toBe("/content?type=news&page=2");
    expect(sanitizeReturnTo("/content?page=2&type=news&sort=updatedAt&direction=desc")).toBe("/content?type=news&page=2");
  });

  it("drops unknown parameters and invalid values", () => {
    expect(sanitizeReturnTo("/content?evil=1&status=NOPE&type=news")).toBe("/content?type=news");
  });

  it.each([
    "https://evil.example/content",
    "//evil.example",
    "//evil.example/content?x=1",
    "/\\evil.example",
    "javascript:alert(1)",
    "/content/new",
    "/content/abc?returnTo=/content",
    "/contentx",
    "/content#fragment",
    "/content/",
    "content?type=news",
    "",
  ])("rejects %j", (value) => {
    expect(sanitizeReturnTo(value)).toBeNull();
  });

  it("rejects values that are not a single string", () => {
    expect(sanitizeReturnTo(undefined)).toBeNull();
    expect(sanitizeReturnTo(["/content", "/content?type=news"])).toBeNull();
  });
});

describe("editorHref", () => {
  it("opens the editor plainly when the list had no view state", () => {
    expect(editorHref("abc-123", "/content")).toBe("/content/abc-123");
  });

  it("carries the list view in returnTo, encoded", () => {
    expect(editorHref("abc-123", "/content?type=news&q=audit")).toBe(
      "/content/abc-123?returnTo=%2Fcontent%3Ftype%3Dnews%26q%3Daudit",
    );
  });

  it("round-trips with sanitizeReturnTo", () => {
    const href = editorHref("abc-123", "/content?status=DRAFT&q=a%26b");
    const returnTo = new URL(href, "http://localhost").searchParams.get("returnTo");
    expect(sanitizeReturnTo(returnTo)).toBe("/content?status=DRAFT&q=a%26b");
  });
});
