import { describe, expect, it } from "vitest";
import { isValidLinkHref } from "./linkHref";

describe("isValidLinkHref", () => {
  // Cases accepted by the previous inline regex on main (/^(https?:\/\/|mailto:|\/|#)\S*$/i)
  it.each(["https://", "http://", "https:///", "mailto:", "MAILTO:", "#", "//example.com", "/\\example.com"])(
    "rejects incomplete or protocol-relative URL %j",
    (input) => {
      expect(isValidLinkHref(input)).toBe(false);
    },
  );

  // Regression guards: valid URLs that must stay accepted
  it.each([
    "https://example.com",
    "HTTPS://EXAMPLE.COM/docs",
    "http://example.com/a?b=1#c",
    "http://localhost:3000/docs",
    "mailto:test@example.com",
    "mailto:test@example.com?subject=Hi",
    "/",
    "/docs",
    "/docs/getting-started#intro",
    "#section",
    "  https://example.com  ",
  ])("accepts valid link href %j", (input) => {
    expect(isValidLinkHref(input)).toBe(true);
  });

  // Regression guards: invalid inputs that must stay rejected
  it.each([
    "",
    "   ",
    "http:foo",
    "https:foo",
    "javascript:alert(1)",
    "data:text/html,hi",
    "ftp://example.com",
    "example.com",
    "https://example.com/a b",
    "/docs with space",
    "#two words",
    "mailto:a@b.com extra",
  ])("rejects unsupported or whitespace-containing href %j", (input) => {
    expect(isValidLinkHref(input)).toBe(false);
  });
});
