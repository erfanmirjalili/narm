import { SearchIcon } from "@/components/icons";
import { SEARCH_QUERY_MAX_LENGTH } from "@/domain/content/search";

/**
 * Compact search form used in the top bar. The header is the single search
 * entry point across the authenticated app; the results page renders only
 * results and suggestions.
 */
export function ContentSearchForm({
  defaultValue = "",
}: {
  defaultValue?: string;
}) {
  return (
    <form
      action="/search"
      method="get"
      role="search"
      data-testid="content-search-form"
      className="flex w-full items-center gap-1.5"
    >
      <label htmlFor="content-search-input" className="sr-only">
        جست‌وجو در دوره‌ها و درس‌ها
      </label>
      <div className="relative min-w-0 flex-1">
        <SearchIcon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input
          id="content-search-input"
          type="search"
          name="q"
          defaultValue={defaultValue}
          maxLength={SEARCH_QUERY_MAX_LENGTH}
          placeholder="جست‌وجو در عنوان و متن درس‌ها…"
          className="min-h-10 w-full rounded-xl border border-line bg-surface-2/50 pe-3 ps-9 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15"
        />
      </div>
      <button
        type="submit"
        aria-label="جست‌وجو"
        className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong sm:px-4"
      >
        <SearchIcon className="size-4" />
        <span className="hidden sm:inline">جست‌وجو</span>
      </button>
    </form>
  );
}
