import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/server/auth/guards";
import {
  restoreAiUserAction,
  suspendAiUserAction,
  updateAiSettingsAction,
} from "@/server/actions/admin-ai";
import {
  AI_USAGE_RANGES,
  getAiAdminSettings,
  getAiUsageOverview,
  parseAiUsageRange,
} from "@/server/services/ai-usage";

export const metadata: Metadata = { title: "مصرف AI" };

type AiUsagePageProps = {
  searchParams: Promise<{ days?: string; ok?: string; error?: string }>;
};

const OK_MESSAGES: Record<string, string> = {
  suspended: "دسترسی AI این کاربر محدود شد و در لاگ حسابرسی ثبت شد.",
  restored: "دسترسی AI این کاربر دوباره فعال شد.",
  settings: "تنظیمات سهمیه و کلیدهای قابلیت AI ذخیره شد.",
};

const FEATURE_LABELS: Record<string, string> = {
  tutor: "مربی AI",
  short_answer_feedback: "بازخورد پاسخ کوتاه",
};

const STATUS_LABELS: Record<string, string> = {
  OK: "موفق",
  INVALID: "خروجی نامعتبر",
  ERROR: "خطا",
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

function usd(value: number): string {
  return `$${value.toFixed(4)}`;
}

function timestamp(value: Date): string {
  return value.toISOString().slice(0, 16).replace("T", " ");
}

export default async function AiUsagePage({ searchParams }: AiUsagePageProps) {
  await requireRole("ADMIN", "/admin/ai-usage");
  const { days, ok, error } = await searchParams;
  const range = parseAiUsageRange(days);
  const [overview, adminSettings] = await Promise.all([
    getAiUsageOverview(range),
    getAiAdminSettings(),
  ]);

  const successCount = overview.statusCounts.OK ?? 0;
  const successRate =
    overview.totals.requests === 0
      ? 0
      : Math.round((successCount / overview.totals.requests) * 100);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-widest text-brand">پنل مدیر</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">مصرف و هزینهٔ AI</h1>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-muted">
            فقط فراخوانی providerهای واقعی (هزینه‌دار) ثبت می‌شوند. پاسخ‌های
            mock و کش‌شده سهمیه مصرف نمی‌کنند. محدودکردن کاربر فقط AI را می‌بندد،
            نه ورود، درس یا کوییز را.
          </p>
        </div>
        <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted">
          از {timestamp(overview.since)}
        </span>
      </header>

      <nav aria-label="بازهٔ زمانی" className="flex flex-wrap gap-2">
        {AI_USAGE_RANGES.map((value) => (
          <Link
            key={value}
            href={`/admin/ai-usage?days=${value}`}
            aria-current={range === value ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              range === value
                ? "border-brand bg-brand-soft text-brand-ink"
                : "border-line bg-surface text-muted hover:text-ink"
            }`}
          >
            {fa(value)} روز
          </Link>
        ))}
      </nav>

      {ok && OK_MESSAGES[ok] ? (
        <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">
          {OK_MESSAGES[ok]}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}

      <section
        aria-labelledby="ai-settings-heading"
        className="rounded-2xl border border-line bg-surface p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="ai-settings-heading" className="text-lg font-bold text-ink">
              تنظیمات سهمیه و کلیدهای قابلیت
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-7 text-muted">
              سقف‌ها برای هر کاربر اعمال می‌شوند. خاموش‌کردن هر قابلیت فقط
              همان قابلیت را به پاسخ قطعی برمی‌گرداند و به درس، کوییز، نمره یا XP
              دست نمی‌زند.
            </p>
          </div>
          <span className="rounded-full border border-line bg-surface-2 px-3 py-1 text-xs text-muted">
            {adminSettings.persisted
              ? `آخرین ذخیره: ${timestamp(adminSettings.updatedAt ?? new Date())}`
              : "مقادیر پیش‌فرض env — هنوز ذخیره نشده"}
          </span>
        </div>

        <form
          action={updateAiSettingsAction}
          data-testid="ai-settings-form"
          className="mt-4 grid gap-4 md:grid-cols-2"
        >
          <label htmlFor="ai-requests-per-minute" className="space-y-1.5 text-sm">
            <span className="block font-medium text-ink">
              سقف درخواست در دقیقه (هر کاربر)
            </span>
            <input
              id="ai-requests-per-minute"
              name="requestsPerMinute"
              type="number"
              min={1}
              max={600}
              step={1}
              required
              defaultValue={adminSettings.settings.requestsPerMinute}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              dir="ltr"
            />
            <span className="block text-xs text-muted">بین ۱ تا ۶۰۰.</span>
          </label>

          <label htmlFor="ai-daily-token-budget" className="space-y-1.5 text-sm">
            <span className="block font-medium text-ink">
              بودجهٔ توکن روزانه (هر کاربر)
            </span>
            <input
              id="ai-daily-token-budget"
              name="dailyTokenBudget"
              type="number"
              min={0}
              max={10_000_000}
              step={1}
              required
              defaultValue={adminSettings.settings.dailyTokenBudget}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              dir="ltr"
            />
            <span className="block text-xs text-muted">
              ۰ یعنی بدون سقف؛ حداکثر ۱۰٬۰۰۰٬۰۰۰ توکن در روز.
            </span>
          </label>

          <div className="space-y-2 md:col-span-2">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="tutorEnabled"
                defaultChecked={adminSettings.settings.enabled.tutor}
                className="size-4 rounded border-line accent-brand"
              />
              مربی AI (Tutor) فعال باشد
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="feedbackEnabled"
                defaultChecked={adminSettings.settings.enabled.short_answer_feedback}
                className="size-4 rounded border-line accent-brand"
              />
              بازخورد کیفی پاسخ کوتاه فعال باشد
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <button
              type="submit"
              className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-on-brand transition hover:opacity-90"
            >
              ذخیرهٔ تنظیمات
            </button>
            {adminSettings.updatedByEmail ? (
              <span className="text-xs text-muted" dir="ltr">
                {adminSettings.updatedByEmail}
              </span>
            ) : null}
          </div>
        </form>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "درخواست واقعی", value: fa(overview.totals.requests) },
          { label: "کاربر فعال", value: fa(overview.totals.activeUsers) },
          { label: "توکن مصرف‌شده", value: fa(overview.totals.totalTokens) },
          { label: "هزینهٔ تخمینی", value: usd(overview.totals.costUsd) },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-line bg-surface p-4 shadow-card"
          >
            <p className="text-xs text-muted">{card.label}</p>
            <p className="mt-2 text-2xl font-bold text-ink" dir="ltr">
              {card.value}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-ink">نرخ موفقیت پاسخ‌ها</span>
          <span className="text-muted">
            {fa(successCount)} موفق · {fa(overview.statusCounts.INVALID ?? 0)} نامعتبر ·{" "}
            {fa(overview.statusCounts.ERROR ?? 0)} خطا
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${successRate}%` }}
            role="presentation"
          />
        </div>
        <p className="mt-2 text-xs text-muted">{fa(successRate)}٪ از درخواست‌ها خروجی معتبر گرفتند.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-ink">تفکیک بر اساس قابلیت</h2>
        {overview.byFeature.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted">
            هنوز فراخوانی واقعی AI در این بازه ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-125 text-sm">
              <thead className="bg-surface-2 text-xs text-muted">
                <tr>
                  <th className="px-4 py-2 text-right font-medium">قابلیت</th>
                  <th className="px-4 py-2 text-right font-medium">درخواست</th>
                  <th className="px-4 py-2 text-right font-medium">توکن</th>
                  <th className="px-4 py-2 text-right font-medium">هزینه</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {overview.byFeature.map((row) => (
                  <tr key={row.feature}>
                    <td className="px-4 py-2.5 font-medium text-ink">
                      {FEATURE_LABELS[row.feature] ?? row.feature}
                    </td>
                    <td className="px-4 py-2.5 text-ink-soft" dir="ltr">
                      {fa(row.requests)}
                    </td>
                    <td className="px-4 py-2.5 text-ink-soft" dir="ltr">
                      {fa(row.totalTokens)}
                    </td>
                    <td className="px-4 py-2.5 text-ink-soft" dir="ltr">
                      {usd(row.costUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-ink">کاربران پرمصرف</h2>
        {overview.topUsers.length === 0 ? (
          <p className="text-sm text-muted">داده‌ای برای نمایش نیست.</p>
        ) : (
          <ul className="space-y-3">
            {overview.topUsers.map((row) => (
              <li
                key={row.userId}
                data-testid={`ai-user-${row.userId}`}
                className="rounded-2xl border border-line bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {row.name ?? "بدون نام"}{" "}
                      <span className="font-normal text-muted" dir="ltr">
                        ({row.email})
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted" dir="ltr">
                      {fa(row.requests)} درخواست · {fa(row.totalTokens)} توکن ·{" "}
                      {usd(row.costUsd)}
                    </p>
                    {row.blockedAt ? (
                      <p className="mt-1.5 text-xs text-danger-ink">
                        محدود از {timestamp(row.blockedAt)} — دلیل:{" "}
                        {row.blockReason ?? "—"}
                      </p>
                    ) : null}
                  </div>

                  {row.blockedAt ? (
                    <form action={restoreAiUserAction}>
                      <input type="hidden" name="userId" value={row.userId} />
                      <button
                        type="submit"
                        className="rounded-xl bg-accent-soft px-4 py-2 text-xs font-semibold text-accent-ink transition hover:opacity-90"
                      >
                        فعال‌کردن دوبارهٔ AI
                      </button>
                    </form>
                  ) : (
                    <form
                      action={suspendAiUserAction}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input type="hidden" name="userId" value={row.userId} />
                      <input
                        name="reason"
                        required
                        minLength={3}
                        maxLength={200}
                        placeholder="دلیل محدودسازی"
                        aria-label="دلیل محدودسازی"
                        className="min-w-40 rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-danger focus:ring-2 focus:ring-danger/20"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-danger-soft px-4 py-2 text-xs font-semibold text-danger-ink transition hover:bg-danger hover:text-on-danger"
                      >
                        محدودکردن AI
                      </button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-ink">آخرین درخواست‌ها</h2>
        {overview.recent.length === 0 ? (
          <p className="text-sm text-muted">هنوز ردیفی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-200 text-xs">
              <thead className="bg-surface-2 text-muted">
                <tr>
                  <th className="px-3 py-2 text-right font-medium">زمان</th>
                  <th className="px-3 py-2 text-right font-medium">کاربر</th>
                  <th className="px-3 py-2 text-right font-medium">قابلیت</th>
                  <th className="px-3 py-2 text-right font-medium">مدل</th>
                  <th className="px-3 py-2 text-right font-medium">وضعیت</th>
                  <th className="px-3 py-2 text-right font-medium">توکن</th>
                  <th className="px-3 py-2 text-right font-medium">تأخیر</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {overview.recent.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-muted" dir="ltr">
                      {timestamp(row.createdAt)}
                    </td>
                    <td className="px-3 py-2 text-ink-soft">
                      <span dir="ltr">{row.userEmail}</span>
                    </td>
                    <td className="px-3 py-2 text-ink-soft">
                      {FEATURE_LABELS[row.feature] ?? row.feature}
                    </td>
                    <td className="max-w-40 truncate px-3 py-2 text-muted" dir="ltr">
                      {row.model}
                    </td>
                    <td className="px-3 py-2 text-ink-soft">
                      {STATUS_LABELS[row.status] ?? row.status}
                    </td>
                    <td className="px-3 py-2 text-ink-soft" dir="ltr">
                      {fa(row.totalTokens)}
                    </td>
                    <td className="px-3 py-2 text-muted" dir="ltr">
                      {fa(row.latencyMs)}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
