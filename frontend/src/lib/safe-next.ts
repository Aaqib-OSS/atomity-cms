const SAFE_NEXT_ORIGIN = "http://safe-next.invalid";
const FALLBACK = "/content";

/** Returns a canonical in-app path for the post-login redirect, or `/content`. */
export function safeNext(next: string | undefined): string {
  // `next` comes from the URL, so check the type at runtime too: a non-string must never reach `.startsWith`.
  if (typeof next !== "string" || !next.startsWith("/")) return FALLBACK;

  try {
    const parsed = new URL(next, SAFE_NEXT_ORIGIN);
    if (parsed.origin !== SAFE_NEXT_ORIGIN) return FALLBACK;

    const candidate = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (!candidate.startsWith("/") || candidate.startsWith("//")) return FALLBACK;

    const verified = new URL(candidate, SAFE_NEXT_ORIGIN);
    if (verified.origin !== SAFE_NEXT_ORIGIN || verified.href !== `${SAFE_NEXT_ORIGIN}${candidate}`) {
      return FALLBACK;
    }

    return candidate;
  } catch {
    return FALLBACK;
  }
}
