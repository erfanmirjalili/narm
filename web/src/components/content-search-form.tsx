import { SearchIcon } from "@/components/icons";
import { SEARCH_QUERY_MAX_LENGTH } from "@/domain/content/search";

export function ContentSearchForm({
  defaultValue = "",
  autoFocus = false,
}: {
  defaultValue?: string;
  autoFocus?: boolean;
}) {
  return (
    <form
      action="/search"
      method="get"
      role="search"
      data-testid="content-search-form"
      className="flex flex-col gap-2 sm:flex-row"
    >
      <label htmlFor="content-search-input" className="sr-only">
        جست‌وجو در دوره‌ها و درس‌ها
      </label>
      <div className="relative min-w-0 flex-1">
        <SearchIcon className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input
          id="content-search-input"
          type="search"
          name="q"
          defaultValue={defaultValue}
          maxLength={SEARCH_QUERY_MAX_LENGTH}
          autoFocus={autoFocus}
          placeholder="جست‌وجو در عنوان و متن درس‌ها…"
          className="min-h-11 w-full rounded-2xl border border-line bg-surface-2/50 pe-4 ps-10 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15"
        />
      </div>
      <button
        type="submit"
        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
      >
        <SearchIcon className="size-4" />
        جست‌وجو
      </button>
    </form>
  );
}
