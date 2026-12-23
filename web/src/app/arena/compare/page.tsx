import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeftIcon, LayersIcon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { ARENA_SCENARIOS } from "@/domain/arena/catalog";
import {
  ARENA_COMPARE_CAVEAT,
  compareArenaResults,
  parseArenaShareInput,
  type ArenaComparison,
} from "@/domain/arena/compare";
import { formatArenaNumber } from "@/domain/arena/format";
import { isFeatureEnabled } from "@/lib/features";

export const metadata: Metadata = {
  title: "مقایسهٔ نتیجهٔ آرنا",
  robots: { index: false, follow: false },
};

type ComparePageProps = {
  searchParams: Promise<{ mine?: string; theirs?: string; scenario?: string }>;
};

function formatRowValue(key: string, value: number): string {
  return key === "score"
    ? formatArenaNumber(value)
    : `${formatArenaNumber(value)}٪`;
}

function formatDelta(key: string, delta: number): string {
  if (delta === 0) return "برابر";
  const sign = delta > 0 ? "+" : "−";
  return key === "score"
    ? `${sign}${formatArenaNumber(Math.abs(delta))}`
    : `${sign}${formatArenaNumber(Math.abs(delta))}٪`;
}

export default async function ArenaComparePage({ searchParams }: ComparePageProps) {
  await connection();
  if (!isFeatureEnabled("arena")) notFound();

  const { mine = "", theirs = "", scenario = "" } = await searchParams;
  const rawMine = mine.trim();
  const rawTheirs = theirs.trim();
  const scenarioParam = scenario.trim();
  const fallbackSlug = ARENA_SCENARIOS.find(
    (item) => item.slug === scenarioParam,
  )?.slug;

  let error: string | null = null;
  let comparison: ArenaComparison | null = null;

  if (rawMine && rawTheirs) {
    const mineParsed = parseArenaShareInput(rawMine, fallbackSlug);
    const theirsParsed = parseArenaShareInput(rawTheirs, fallbackSlug);

    if (!mineParsed || !theirsParsed) {
      error =
        "هر دو ورودی باید لینک نتیجه یا کد معتبر آرنا باشند. لینک کامل صفحهٔ نتیجه را کپی کن یا کد را همراه سناریو وارد کن.";
    } else if (mineParsed.scenarioSlug !== theirsParsed.scenarioSlug) {
      error =
        "هر دو نتیجه باید از یک سناریو باشند تا شاخص‌ها قابل مقایسه باشند.";
    } else {
      comparison = compareArenaResults({
        scenarioSlug: mineParsed.scenarioSlug,
        mineCode: mineParsed.code,
        theirsCode: theirsParsed.code,
      });
      if (!comparison) {
        error = "خواندن این دو نتیجه ممکن نشد؛ لینک‌ها را دوباره بررسی کن.";
      }
    }
  } else if (rawMine || rawTheirs) {
    error = "برای مقایسه، نتیجهٔ هر دو نفر را وارد کن.";
  }

  return (
    <div className="space-y-6" data-testid="arena-compare-page">
      <PageHeader
        eyebrow="آرنای نارم"
        icon={LayersIcon}
        title="مقایسهٔ نتیجهٔ آرنا"
        description={`${ARENA_COMPARE_CAVEAT} می‌توانی لینک نتیجهٔ خودت و دوستت را بچسبانی یا کد نتیجه را همراه سناریو وارد کنی. مقایسه فقط با همان موتور قطعی آرنا انجام می‌شود و هیچ داده‌ای از حساب کسی خوانده نمی‌شود.`}
        actions={
          <Link
            href="/arena"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            <ArrowLeftIcon className="size-4" />
            همهٔ سناریوها
          </Link>
        }
      />

      <section className="rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6">
        <form method="get" action="/arena/compare" className="grid gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-bold text-ink-soft">
              نتیجهٔ تو (لینک یا کد)
              <input
                type="text"
                name="mine"
                required
                maxLength={600}
                defaultValue={rawMine}
                dir="ltr"
                placeholder="/arena/result/last-ticket/v1-0000 یا v1-0000"
                className="rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-bold text-ink-soft">
              نتیجهٔ دوستت (لینک یا کد)
              <input
                type="text"
                name="theirs"
                required
                maxLength={600}
                defaultValue={rawTheirs}
                dir="ltr"
                placeholder="/arena/result/last-ticket/v1-0110 یا v1-0110"
                className="rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-56 flex-1 flex-col gap-1.5 text-xs font-bold text-ink-soft">
              سناریو (فقط اگر کد کوتاه وارد می‌کنی)
              <select
                name="scenario"
                defaultValue={fallbackSlug ?? ""}
                className="rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm text-ink outline-none transition focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15"
              >
                <option value="">تشخیص از روی لینک</option>
                {ARENA_SCENARIOS.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              data-testid="arena-compare-submit"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-brand px-6 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              مقایسه کن
            </button>
          </div>
        </form>

        {error ? (
          <p
            role="alert"
            data-testid="arena-compare-error"
            className="mt-4 rounded-2xl bg-danger-soft px-4 py-3 text-sm leading-6 text-danger-ink ring-1 ring-inset ring-danger/25"
          >
            {error}
          </p>
        ) : null}
      </section>

      {comparison ? (
        <section
          aria-labelledby="arena-compare-result"
          data-testid="arena-compare-result"
          className="rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow text-xs font-bold text-brand-ink">
                نتیجهٔ مقایسه
              </p>
              <h2
                id="arena-compare-result"
                className="mt-1 text-xl font-bold text-ink"
              >
                {comparison.scenarioTitle}
              </h2>
              <p className="mt-1 text-sm leading-7 text-muted">
                {comparison.summary}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset ${
                comparison.lead === "mine"
                  ? "bg-accent-soft text-accent-ink ring-accent/25"
                  : comparison.lead === "theirs"
                    ? "bg-warn-soft text-warn-ink ring-warn/25"
                    : "bg-surface-2 text-muted ring-line"
              }`}
            >
              {comparison.lead === "mine"
                ? "تو جلوتری"
                : comparison.lead === "theirs"
                  ? "دوستت جلوتر است"
                  : "برابر"}
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-brand/25 bg-brand-soft/40 p-4">
              <p className="text-xs font-bold text-brand-ink">تو</p>
              <p className="mt-1 text-2xl font-bold text-ink">
                {formatArenaNumber(comparison.mine.score)} از ۱۰۰
              </p>
              <p className="mt-1 text-xs text-muted">
                سبک: {comparison.mine.profileTitle}
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
              <p className="text-xs font-bold text-ink-soft">دوستت</p>
              <p className="mt-1 text-2xl font-bold text-ink">
                {formatArenaNumber(comparison.theirs.score)} از ۱۰۰
              </p>
              <p className="mt-1 text-xs text-muted">
                سبک: {comparison.theirs.profileTitle}
              </p>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[28rem] border-separate border-spacing-y-2 text-sm">
              <caption className="sr-only">
                مقایسهٔ شاخص‌های دو نتیجه
              </caption>
              <thead>
                <tr className="text-xs text-muted">
                  <th scope="col" className="px-3 py-1 text-start font-semibold">
                    شاخص
                  </th>
                  <th scope="col" className="px-3 py-1 text-start font-semibold">
                    تو
                  </th>
                  <th scope="col" className="px-3 py-1 text-start font-semibold">
                    دوستت
                  </th>
                  <th scope="col" className="px-3 py-1 text-start font-semibold">
                    فاصله
                  </th>
                </tr>
              </thead>
              <tbody>
                {comparison.rows.map((row) => (
                  <tr
                    key={row.key}
                    data-testid={`arena-compare-row-${row.key}`}
                    className="bg-surface-2/45 text-ink-soft ring-1 ring-inset ring-line"
                  >
                    <th
                      scope="row"
                      className="rounded-s-xl px-3 py-2.5 text-start font-bold text-ink"
                    >
                      {row.label}
                    </th>
                    <td className="px-3 py-2.5 font-semibold tabular-nums">
                      {formatRowValue(row.key, row.mine)}
                    </td>
                    <td className="px-3 py-2.5 font-semibold tabular-nums">
                      {formatRowValue(row.key, row.theirs)}
                    </td>
                    <td
                      className={`rounded-e-xl px-3 py-2.5 font-bold tabular-nums ${
                        row.delta > 0
                          ? "text-accent-ink"
                          : row.delta < 0
                            ? "text-warn-ink"
                            : "text-muted"
                      }`}
                    >
                      {formatDelta(row.key, row.delta)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-4 rounded-2xl border border-dashed border-line-strong bg-surface-2/45 px-4 py-3 text-xs leading-6 text-muted">
            {ARENA_COMPARE_CAVEAT}
          </p>
        </section>
      ) : null}
    </div>
  );
}
