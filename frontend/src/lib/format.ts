const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const DATE_TIME_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(iso: string): string {
  return DATE_FORMAT.format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return DATE_TIME_FORMAT.format(new Date(iso));
}

/** Coarse relative time — "just now", "5 min ago", "3h ago", "2d ago", then a date. */
export function timeAgo(iso: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso);
}

/**
 * "512 B", "340 KB", "2.4 MB". The unit is chosen after rounding, so a size just under 1 MB reads "1 MB" rather
 * than "1024 KB". With `rounding: "up"` the result is never below the real size: use it in a message that sets a
 * size against a limit, where "10 MB, the limit is 10 MB" would explain nothing.
 */
export function formatBytes(bytes: number, rounding: "nearest" | "up" = "nearest"): string {
  if (bytes < 1024) return `${bytes} B`;
  const kilobytes = rounding === "up" ? Math.ceil(bytes / 1024) : Math.round(bytes / 1024);
  if (kilobytes < 1024) return `${kilobytes} KB`;
  const megabytes = bytes / (1024 * 1024);
  return `${rounding === "up" ? Math.ceil(megabytes * 10) / 10 : Number(megabytes.toFixed(1))} MB`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
