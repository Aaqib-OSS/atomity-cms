"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FileText, Plus, SearchX } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { SearchInput } from "@/components/ui/SearchInput";
import { Select } from "@/components/ui/Select";
import { PostStatusChip } from "@/components/ui/StatusChip";
import { TypeChip } from "@/components/ui/TypeChip";
import { useAsync } from "@/hooks/useAsync";
import { formatDateTime, timeAgo } from "@/lib/format";
import { POST_STATUSES, type ContentTypeDefinition, type PostStatus, type PostSummary } from "@/types/post";
import { getContentTypes, listPosts } from "./api";
import { describeDestination, typeLabel } from "./form";
import { buildListHref, editorHref, isListSortKey, parseListQuery, type ListQuery } from "./listParams";

const PAGE_SIZE = 10;
const HIDE_ON_NARROW_CARD = "@max-[32rem]:hidden";
/** How long typing in the search box waits before it is written to the URL (and the list reloads). */
const SEARCH_DEBOUNCE_MS = 250;

const STATUS_LABELS: Record<PostStatus, string> = { DRAFT: "Drafts", PUBLISHED: "Published", ARCHIVED: "Archived" };

export function ContentListCanvas() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // The URL is the single source of truth for type, status, search, sort and page. Reloading, sharing the link
  // and coming back from the editor all work because there is no second copy of this state to fall out of sync.
  const urlQuery = parseListQuery(searchParams);
  const urlHref = buildListHref(urlQuery);

  // What the search box shows. It runs ahead of the URL while the user types and is written to the URL after a pause.
  const [draft, setDraft] = useState(urlQuery.q);
  const [choosingType, setChoosingType] = useState(false);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ urlQuery, urlHref });
  useEffect(() => {
    latest.current = { urlQuery, urlHref };
  });

  const cancelTimer = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  // A navigation this screen started and has not yet seen arrive in the URL, to tell it apart from Back, Forward or a link.
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [syncedHref, setSyncedHref] = useState(urlHref);
  const [externalNavigations, setExternalNavigations] = useState(0);
  if (urlHref !== syncedHref) {
    // React's "adjust state when something changes" pattern, as in useAsync: set during render, guarded by the comparison.
    setSyncedHref(urlHref);
    setPendingHref(null);
    if (pendingHref !== urlHref) {
      // The URL moved without us (Back, Forward, a link): the search box follows it, and whatever it was about to write is stale.
      setDraft(urlQuery.q);
      setExternalNavigations((count) => count + 1);
    }
  }
  useEffect(() => {
    cancelTimer();
  }, [externalNavigations, cancelTimer]);
  useEffect(() => cancelTimer, [cancelTimer]);

  const go = useCallback(
    (next: ListQuery, mode: "push" | "replace") => {
      cancelTimer();
      const href = buildListHref(next);
      if (href === latest.current.urlHref) return;
      setPendingHref(href);
      if (mode === "push") router.push(href);
      else router.replace(href);
    },
    [router, cancelTimer],
  );

  /** The current list state with the given changes. A change always starts again at the first page; text typed but not yet in the URL is kept. */
  const nextQuery = (changes: Partial<ListQuery>): ListQuery => ({ ...urlQuery, q: draft, page: 0, ...changes });

  const onSearchChange = (value: string) => {
    setDraft(value);
    cancelTimer();
    // Debounced search edits the current history entry instead of adding one per pause.
    timer.current = setTimeout(() => {
      timer.current = null;
      go({ ...latest.current.urlQuery, q: value, page: 0 }, "replace");
    }, SEARCH_DEBOUNCE_MS);
  };

  const onClearFilters = () => {
    cancelTimer();
    setDraft("");
    go({ ...urlQuery, type: "", status: "", q: "", page: 0 }, "push");
  };

  const types = useAsync(getContentTypes, []);
  const posts = useAsync(
    () =>
      listPosts({
        type: urlQuery.type || undefined,
        status: urlQuery.status || undefined,
        q: urlQuery.q,
        sort: urlQuery.sort.key,
        direction: urlQuery.sort.direction,
        page: urlQuery.page,
        size: PAGE_SIZE,
      }),
    [urlQuery.type, urlQuery.status, urlQuery.q, urlQuery.sort.key, urlQuery.sort.direction, urlQuery.page],
  );

  // A page past the end (an old link, or items deleted since) is corrected to the last page instead of showing an empty list.
  // Only judged once the result is for the current URL: while a request is running, `posts.data` still belongs to the previous one.
  const lastPage = posts.data ? Math.max(posts.data.meta.totalPages - 1, 0) : 0;
  const pageOutOfRange = Boolean(posts.data) && !posts.loading && urlQuery.page > lastPage;
  useEffect(() => {
    if (pageOutOfRange) go({ ...latest.current.urlQuery, page: lastPage }, "replace");
  }, [pageOutOfRange, lastPage, go]);

  const hasFilters = Boolean(urlQuery.type || urlQuery.status || draft);
  const rows = posts.data?.items ?? [];
  const isFirstLoad = (posts.loading && !posts.data) || pageOutOfRange;
  // Where the editor's "Content" link leads back to: this view, including search text that has not reached the URL yet.
  const returnHref = buildListHref({ ...urlQuery, q: draft });
  const typeOptions = (types.data ?? []).map((t) => ({ value: t.key, label: t.displayName }));
  if (urlQuery.type && types.data && !typeOptions.some((o) => o.value === urlQuery.type)) {
    // A link can carry a type that does not exist (any more); show it as what is being filtered rather than as "All types".
    typeOptions.push({ value: urlQuery.type, label: urlQuery.type });
  }

  const columns: DataTableColumn<PostSummary>[] = [
    {
      key: "title",
      header: "Title",
      sortable: true,
      render: (item) => (
        <div className="min-w-0">
          <div className={`truncate font-semibold @max-[32rem]:whitespace-normal @max-[32rem]:[overflow-wrap:anywhere]${item.title ? "" : " text-muted italic"}`}>
            {item.title || "Untitled"}
          </div>
          <div className="truncate font-mono text-[11px] text-muted">/{item.slug}</div>
          <div className="mt-1 hidden flex-wrap gap-1 @max-[32rem]:flex">
            <TypeChip className="min-w-0 max-w-full whitespace-normal [overflow-wrap:anywhere]">
              {typeLabel(types.data, item.type)}
            </TypeChip>
            <PostStatusChip status={item.status} />
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      width: "150px",
      visibilityClassName: HIDE_ON_NARROW_CARD,
      render: (item) => <TypeChip>{typeLabel(types.data, item.type)}</TypeChip>,
    },
    {
      key: "status",
      header: "Status",
      width: "112px",
      visibilityClassName: HIDE_ON_NARROW_CARD,
      render: (item) => <PostStatusChip status={item.status} />,
    },
    {
      key: "updatedAt",
      header: "Updated",
      width: "116px",
      sortable: true,
      render: (item) => (
        <span title={formatDateTime(item.updatedAt)} className="text-secondary">
          {timeAgo(item.updatedAt)}
        </span>
      ),
    },
  ];

  const onSortChange = (key: string) => {
    if (!isListSortKey(key)) return;
    const current = urlQuery.sort;
    go(nextQuery({ sort: { key, direction: current.key === key ? (current.direction === "asc" ? "desc" : "asc") : key === "title" ? "asc" : "desc" } }), "push");
  };

  const newContentButton = (small = false) => (
    <button type="button" className={small ? "btn btn-primary btn-sm" : "btn btn-primary"} onClick={() => setChoosingType(true)}>
      <Plus size={small ? 13 : 14} aria-hidden />
      New content
    </button>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 p-[var(--page-pad)]">
      <PageHeader title="Content" description="News, careers, documentation and knowledge-base articles." actions={newContentButton()} />

      <div className="rounded-lg border-[1.5px] border-line bg-card shadow-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3.5 py-3">
          <div className="min-w-[220px] flex-1">
            <SearchInput
              label="Search content"
              placeholder="Search title, slug or content"
              value={draft}
              onChange={onSearchChange}
            />
          </div>
          <Select
            aria-label="Filter by type"
            value={urlQuery.type}
            onChange={(e) => go(nextQuery({ type: e.target.value }), "push")}
            className="w-[170px]"
            options={[{ value: "", label: "All types" }, ...typeOptions]}
          />
          <Select
            aria-label="Filter by status"
            value={urlQuery.status}
            onChange={(e) => go(nextQuery({ status: e.target.value as PostStatus | "" }), "push")}
            className="w-[150px]"
            options={[{ value: "", label: "All statuses" }, ...POST_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))]}
          />
          {hasFilters && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClearFilters}
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="@container min-w-0 px-1">
          {posts.error ? (
            <div className="p-4">
              <ErrorState title="Couldn't load content" error={posts.error} onRetry={posts.reload} />
            </div>
          ) : !isFirstLoad && rows.length === 0 ? (
            <div className="p-4">
              {hasFilters ? (
                <EmptyState icon={SearchX} title="Nothing matches" description="Try a different search, type or status." />
              ) : (
                <EmptyState
                  icon={FileText}
                  title="No content yet"
                  description="Your first item is one click away."
                  action={newContentButton(true)}
                />
              )}
            </div>
          ) : (
            <DataTable
              caption="Content"
              columns={columns}
              rows={rows}
              rowKey={(item) => item.id}
              onRowClick={(item) => router.push(editorHref(item.id, returnHref))}
              sort={urlQuery.sort}
              onSortChange={onSortChange}
              loading={isFirstLoad}
            />
          )}
        </div>

        {posts.data && posts.data.meta.totalElements > 0 && (
          <div className="border-t border-line px-3.5 py-2">
            <Pagination meta={posts.data.meta} onPageChange={(page) => go(nextQuery({ page }), "push")} noun="items" />
          </div>
        )}
      </div>

      {choosingType && (
        <TypePickerModal
          types={types.data}
          error={types.error}
          onRetry={types.reload}
          onClose={() => setChoosingType(false)}
          onPick={(key) => router.push(`/content/new?type=${encodeURIComponent(key)}`)}
        />
      )}
    </div>
  );
}

/** First step of "New content": what kind of item is it? The editor then builds its form from that type. */
function TypePickerModal({
  types,
  error,
  onRetry,
  onClose,
  onPick,
}: {
  types: ContentTypeDefinition[] | undefined;
  error: Error | undefined;
  onRetry: () => void;
  onClose: () => void;
  onPick: (key: string) => void;
}) {
  return (
    <Modal
      title="New content"
      description="What are you writing?"
      onClose={onClose}
      maxWidth={520}
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Cancel
        </button>
      }
    >
      {error ? (
        <ErrorState title="Couldn't load the content types" error={error} onRetry={onRetry} />
      ) : !types ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-[58px] !rounded-md" />
          ))}
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {types.map((type) => (
            <li key={type.key}>
              <button
                type="button"
                onClick={() => onPick(type.key)}
                className="flex w-full cursor-pointer flex-col gap-0.5 rounded-md border-[1.5px] border-line px-3.5 py-2.5 text-left transition-colors hover:border-line-strong hover:bg-subtle"
              >
                <span className="text-[13px] font-bold">{type.displayName}</span>
                <span className="text-[12px] text-secondary">{type.description}</span>
                <span className="font-mono text-[10.5px] text-muted">{describeDestination(type)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
