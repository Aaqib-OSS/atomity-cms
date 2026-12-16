import { POST_STATUSES, type PostStatus } from "@/types/post";

/**
 * The content list's view state, as it lives in the URL (`/content?type=news&status=DRAFT&q=audit&page=2`).
 *
 * Everything here is pure so it can be tested without React or a router. The list screen treats the URL as
 * the single source of truth: it parses it into a `ListQuery`, and every user action builds the next URL
 * with `buildListHref`.
 */

export const LIST_PATH = "/content";

export const LIST_SORT_KEYS = ["updatedAt", "title"] as const;
export type ListSortKey = (typeof LIST_SORT_KEYS)[number];
export type ListSortDirection = "asc" | "desc";

export interface ListQuery {
  /** Content type key, or "" for all types. */
  type: string;
  /** Status filter, or "" for all statuses. */
  status: PostStatus | "";
  /** Search text, trimmed. "" means no search. */
  q: string;
  sort: { key: ListSortKey; direction: ListSortDirection };
  /** Zero-based, like the API. The URL shows it one-based (`?page=2` is page index 1). */
  page: number;
}

export const DEFAULT_LIST_QUERY: ListQuery = {
  type: "",
  status: "",
  q: "",
  sort: { key: "updatedAt", direction: "desc" },
  page: 0,
};

const MAX_QUERY_LENGTH = 200;
const MAX_PAGE_NUMBER = 1_000_000;
const TYPE_KEY_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** Anything with a `get`, i.e. URLSearchParams and Next's ReadonlyURLSearchParams. */
export interface ParamSource {
  get(name: string): string | null;
}

export function isListSortKey(value: string): value is ListSortKey {
  return (LIST_SORT_KEYS as readonly string[]).includes(value);
}

/** Reads the list state from URL parameters. Unknown or malformed values fall back to the defaults. */
export function parseListQuery(params: ParamSource): ListQuery {
  const rawType = params.get("type") ?? "";
  const rawStatus = params.get("status") ?? "";
  const rawSort = params.get("sort") ?? "";
  const rawDirection = params.get("direction") ?? "";
  const rawPage = params.get("page") ?? "";

  const pageNumber = /^\d+$/.test(rawPage) ? Number(rawPage) : 0;

  return {
    type: TYPE_KEY_PATTERN.test(rawType) ? rawType : DEFAULT_LIST_QUERY.type,
    status: (POST_STATUSES as readonly string[]).includes(rawStatus) ? (rawStatus as PostStatus) : DEFAULT_LIST_QUERY.status,
    q: (params.get("q") ?? "").slice(0, MAX_QUERY_LENGTH).trim(),
    sort: {
      key: isListSortKey(rawSort) ? rawSort : DEFAULT_LIST_QUERY.sort.key,
      direction: rawDirection === "asc" || rawDirection === "desc" ? rawDirection : DEFAULT_LIST_QUERY.sort.direction,
    },
    page: pageNumber >= 1 && pageNumber <= MAX_PAGE_NUMBER ? pageNumber - 1 : DEFAULT_LIST_QUERY.page,
  };
}

/** The URL for a list state. Values that equal the defaults are left out, so the plain list stays `/content`. */
export function buildListHref(query: ListQuery): string {
  const params = new URLSearchParams();
  if (query.type) params.set("type", query.type);
  if (query.status) params.set("status", query.status);
  const q = query.q.slice(0, MAX_QUERY_LENGTH).trim();
  if (q) params.set("q", q);
  if (query.sort.key !== DEFAULT_LIST_QUERY.sort.key) params.set("sort", query.sort.key);
  if (query.sort.direction !== DEFAULT_LIST_QUERY.sort.direction) params.set("direction", query.sort.direction);
  if (query.page > 0) params.set("page", String(query.page + 1));
  const search = params.toString();
  return search ? `${LIST_PATH}?${search}` : LIST_PATH;
}

/**
 * Validates the `returnTo` value an item's editor URL carries, i.e. where "Content" should lead back to.
 *
 * Only `/content` itself or `/content?...` is accepted. The result is rebuilt from the parsed parameters, so
 * what comes back is always a canonical list URL: no other path, host, scheme or unknown parameter can get
 * through (no open redirect). Anything else gives `null`, and callers fall back to plain `/content`.
 */
export function sanitizeReturnTo(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (value === LIST_PATH) return LIST_PATH;
  const prefix = `${LIST_PATH}?`;
  if (!value.startsWith(prefix)) return null;
  return buildListHref(parseListQuery(new URLSearchParams(value.slice(prefix.length))));
}

/** The URL of an existing item's editor, remembering which list view the user came from. */
export function editorHref(id: string, listHref: string): string {
  const base = `${LIST_PATH}/${encodeURIComponent(id)}`;
  return listHref === LIST_PATH ? base : `${base}?returnTo=${encodeURIComponent(listHref)}`;
}
