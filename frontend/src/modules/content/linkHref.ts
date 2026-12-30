/**
 * Checks whether a URL entered in the editor's LinkDialog is valid.
 *
 * Allows:
 * - `http://` and `https://` URLs with an explicit `://` prefix and a non-empty hostname
 * - `mailto:` links with non-empty content after `mailto:` (including query parameters)
 * - single-slash site-relative paths (e.g. `/`, `/docs`), rejecting `//...` and `/\...`
 * - non-empty fragment anchors (e.g. `#section`), rejecting bare `#`
 *
 * Internal whitespace, incomplete prefixes, slashless `http:`/`https:`, and unsupported
 * schemes are rejected. Callers handle empty/whitespace-only input separately so clearing
 * an existing link removes it.
 */
export function isValidLinkHref(raw: string): boolean {
  const value = raw.trim();
  if (!value || /\s/.test(value)) return false;

  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      return (url.protocol === "http:" || url.protocol === "https:") && url.hostname !== "";
    } catch {
      return false;
    }
  }

  if (/^mailto:/i.test(value)) {
    return value.length > "mailto:".length;
  }

  if (value.startsWith("/")) {
    return !value.startsWith("//") && !value.startsWith("/\\");
  }

  if (value.startsWith("#")) {
    return value.length > 1;
  }

  return false;
}
