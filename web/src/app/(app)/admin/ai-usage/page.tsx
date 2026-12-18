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
import {
  BoltIcon,
  ChartIcon,
  ClockIcon,
  SettingsIcon,
  SparklesIcon,
  UsersIcon,
} from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";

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

const inputClass =
  "w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15";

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
      <PageHeader
        eyebrow="پنل مدیر · AI"
        icon={SparklesIcon}
        title="مصرف و هزینهٔ AI"
        description="فقط فراخوانی providerهای واقعی (هزینه‌دار) ثبت می‌شوند. پاسخ‌های mock و کش‌شده سهمیه مصرف نمی‌کنند. محدودکردن کاربر فقط AI را می‌بندد، نه ورود، درس یا کوییز را."
        actions={
          <span className="rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs font-semibold text-muted">
            از {timestamp(overview.since)}
          </span>
        }
      />

      <nav aria-label="بازهٔ زمانی" className="flex flex-wrap gap-2">
        {AI_USAGE_RANGES.map((value) => {
          const active = range === value;
          return (
            <Link
              key={value}
              href={`/admin/ai-usage?days=${value}`}
              aria-current={active ? "page" : undefined}
              className={`rounded-full border px-4 py-2 text-xs font-bold transition ${
                active
                  ? "border-brand bg-brand text-on-brand shadow-sm"
                  : "border-line bg-surface text-muted hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
              }`}
            >
              {fa(value)} روز
            </Link>
          );
        })}
      </nav>

      {ok && OK_MESSAGES[ok] ? (
        <p
          role="status"
          className="rounded-2xl border border-accent/25 bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink"
        >
          {OK_MESSAGES[ok]}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink"
        >
          {error}
        </p>
      ) : null}

      <section className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6">
        <div
          aria-hidden="true"
          className="dot-grid pointer-events-none absolute inset-y-0 end-0 w-1/2 opacity-25 [mask-image:linear-gradient(to_left,black,transparent)]"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/25">
              <SettingsIcon className="size-5" />
            </span>
            <div>
              <h2
                id="ai-settings-heading"
                className="text-lg font-black text-ink"
              >
                تنظیمات سهمیه و کلیدهای قابلیت
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-6 text-muted">
                سقف‌ها برای هر کاربر اعمال می‌شوند. خاموش‌کردن هر قابلیت فقط همان
                قابلیت را به پاسخ قطعی برمی‌گرداند و به درس، کوییز، نمره یا XP
                دست نمی‌زند.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-line bg-surface-2/60 px-3 py-1 text-[11px] font-semibold text-muted">
            {adminSettings.persisted
              ? `آخرین ذخیره: ${timestamp(adminSettings.updatedAt ?? new Date())}`
              : "مقادیر پیش‌فرض env — هنوز ذخیره نشده"}
          </span>
        </div>

        <form
          action={updateAiSettingsAction}
          data-testid="ai-settings-form"
          className="relative mt-5 grid gap-4 border-t border-line pt-5 md:grid-cols-2"
        >
          <label
            htmlFor="ai-requests-per-minute"
            className="block space-y-1.5 text-sm font-bold text-ink"
          >
            <span className="block">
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
              className={`${inputClass} font-semibold`}
              dir="ltr"
            />
            <span className="block text-[11px] font-normal text-muted">
              بین ۱ تا ۶۰۰.
            </span>
          </label>

          <label
            htmlFor="ai-daily-token-budget"
            className="block space-y-1.5 text-sm font-bold text-ink"
          >
            <span className="block">بودجهٔ توکن روزانه (هر کاربر)</span>
            <input
              id="ai-daily-token-budget"
              name="dailyTokenBudget"
              type="number"
              min={0}
              max={10_000_000}
              step={1}
              required
              defaultValue={adminSettings.settings.dailyTokenBudget}
              className={`${inputClass} font-semibold`}
              dir="ltr"
            />
            <span className="block text-[11px] font-normal text-muted">
              ۰ یعنی بدون سقف؛ حداکثر ۱۰٬۰۰۰٬۰۰۰ توکن در روز.
            </span>
          </label>

          <div className="grid gap-2.5 md:col-span-2 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-line bg-surface-2/45 px-4 py-3 text-sm font-semibold text-ink-soft transition hover:border-brand/35 has-[:checked]:border-brand/45 has-[:checked]:bg-brand-soft/60 has-[:checked]:text-brand-ink">
              <input
                type="checkbox"
                name="tutorEnabled"
                defaultChecked={adminSettings.settings.enabled.tutor}
                className="size-4 shrink-0 rounded accent-brand"
              />
              مربی AI (Tutor) فعال باشد
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-line bg-surface-2/45 px-4 py-3 text-sm font-semibold text-ink-soft transition hover:border-brand/35 has-[:checked]:border-brand/45 has-[:checked]:bg-brand-soft/60 has-[:checked]:text-brand-ink">
              <input
                type="checkbox"
                name="feedbackEnabled"
                defaultChecked={
                  adminSettings.settings.enabled.short_answer_feedback
                }
                className="size-4 shrink-0 rounded accent-brand"
              />
              بازخورد کیفی پاسخ کوتاه فعال باشد
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4 md:col-span-2">
            <button
              type="submit"
              className="rounded-2xl bg-brand px-5 py-2.5 text-sm font-black text-on-brand shadow-sm transition hover:bg-brand-strong"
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
          {
            label: "درخواست واقعی",
            value: fa(overview.totals.requests),
            icon: SparklesIcon,
            tone: "bg-brand-soft text-brand-ink",
          },
          {
            label: "کاربر فعال",
            value: fa(overview.totals.activeUsers),
            icon: UsersIcon,
            tone: "bg-accent-soft text-accent-ink",
          },
          {
            label: "توکن مصرف‌شده",
            value: fa(overview.totals.totalTokens),
            icon: BoltIcon,
            tone: "bg-warn-soft text-warn-ink",
          },
          {
            label: "هزینهٔ تخمینی",
            value: usd(overview.totals.costUsd),
            icon: ChartIcon,
            tone: "bg-brand-soft text-brand-ink",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-muted">{card.label}</p>
                <span
                  className={`grid size-9 place-items-center rounded-xl ring-1 ring-inset ring-current/15 ${card.tone}`}
                >
                  <Icon className="size-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-black text-ink" dir="ltr">
                {card.value}
              </p>
            </div>
          );
        })}
      </section>

      <section className="rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-black text-ink">نرخ موفقیت پاسخ‌ها</span>
          <span className="text-xs text-muted">
            {fa(successCount)} موفق · {fa(overview.statusCounts.INVALID ?? 0)}{" "}
            نامعتبر · {fa(overview.statusCounts.ERROR ?? 0)} خطا
          </span>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-2">
          <div
            className="h-full rounded-full bg-gradient-to-l from-accent to-brand"
            style={{ width: `${successRate}%` }}
            role="presentation"
          />
        </div>
        <p className="mt-2 text-xs text-muted">
          {fa(successRate)}٪ از درخواست‌ها خروجی معتبر گرفتند.
        </p>
      </section>

      <section className="space-y-3">
        <SectionHeader id="feature-breakdown-title" title="تفکیک بر اساس قابلیت" />
        {overview.byFeature.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted shadow-card">
            هنوز فراخوانی واقعی AI در این بازه ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-[2rem] border border-line bg-surface shadow-card">
            <table className="w-full min-w-[32rem] text-sm">
              <thead className="bg-surface-2/70 text-[11px] text-muted">
                <tr>
                  <th className="px-4 py-3 text-start font-bold">قابلیت</th>
                  <th className="px-4 py-3 text-start font-bold">درخواست</th>
                  <th className="px-4 py-3 text-start font-bold">توکن</th>
                  <th className="px-4 py-3 text-start font-bold">هزینه</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {overview.byFeature.map((row) => (
                  <tr key={row.feature} className="transition hover:bg-surface-2/40">
                    <td className="px-4 py-3 font-bold text-ink">
                      {FEATURE_LABELS[row.feature] ?? row.feature}
                    </td>
                    <td className="px-4 py-3 text-ink-soft" dir="ltr">
                      {fa(row.requests)}
                    </td>
                    <td className="px-4 py-3 text-ink-soft" dir="ltr">
                      {fa(row.totalTokens)}
                    </td>
                    <td className="px-4 py-3 text-ink-soft" dir="ltr">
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
        <SectionHeader id="top-users-title" title="کاربران پرمصرف" icon={UsersIcon} />
        {overview.topUsers.length === 0 ? (
          <p className="text-sm text-muted">داده‌ای برای نمایش نیست.</p>
        ) : (
          <ul className="space-y-3">
            {overview.topUsers.map((row) => (
              <li
                key={row.userId}
                data-testid={`ai-user-${row.userId}`}
                className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 start-0 w-1 ${
                    row.blockedAt ? "bg-danger" : "bg-gradient-to-b from-brand to-accent"
                  }`}
                />
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-ink">
                      {row.name ?? "بدون نام"}{" "}
                      <span className="font-normal text-muted" dir="ltr">
                        ({row.email})
                      </span>
                    </p>
                    <p className="mt-1.5 text-xs text-muted" dir="ltr">
                      {fa(row.requests)} درخواست · {fa(row.totalTokens)} توکن ·{" "}
                      {usd(row.costUsd)}
                    </p>
                    {row.blockedAt ? (
                      <p className="mt-2 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs font-medium text-danger-ink">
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
                        className="rounded-xl bg-accent-soft px-4 py-2.5 text-xs font-bold text-accent-ink ring-1 ring-inset ring-accent/25 transition hover:bg-accent hover:text-on-accent"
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
                        className="min-w-44 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-xs text-ink outline-none transition placeholder:text-muted focus:border-danger focus:bg-surface focus:ring-4 focus:ring-danger/15"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-danger-soft px-4 py-2.5 text-xs font-bold text-danger-ink ring-1 ring-inset ring-danger/25 transition hover:bg-danger hover:text-on-danger"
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
        <SectionHeader
          id="recent-requests-title"
          title="آخرین درخواست‌ها"
          icon={ClockIcon}
        />
        {overview.recent.length === 0 ? (
          <p className="text-sm text-muted">هنوز ردیفی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto rounded-[2rem] border border-line bg-surface shadow-card">
            <table className="w-full min-w-[50rem] text-xs">
              <thead className="bg-surface-2/70 text-[11px] text-muted">
                <tr>
                  <th className="px-3.5 py-3 text-start font-bold">زمان</th>
                  <th className="px-3.5 py-3 text-start font-bold">کاربر</th>
                  <th className="px-3.5 py-3 text-start font-bold">قابلیت</th>
                  <th className="px-3.5 py-3 text-start font-bold">مدل</th>
                  <th className="px-3.5 py-3 text-start font-bold">وضعیت</th>
                  <th className="px-3.5 py-3 text-start font-bold">توکن</th>
                  <th className="px-3.5 py-3 text-start font-bold">تأخیر</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {overview.recent.map((row) => (
                  <tr key={row.id} className="transition hover:bg-surface-2/40">
                    <td className="whitespace-nowrap px-3.5 py-3 text-muted" dir="ltr">
                      {timestamp(row.createdAt)}
                    </td>
                    <td className="px-3.5 py-3 text-ink-soft">
                      <span dir="ltr">{row.userEmail}</span>
                    </td>
                    <td className="px-3.5 py-3 text-ink-soft">
                      {FEATURE_LABELS[row.feature] ?? row.feature}
                    </td>
                    <td className="max-w-40 truncate px-3.5 py-3 text-muted" dir="ltr">
                      {row.model}
                    </td>
                    <td className="px-3.5 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          row.status === "OK"
                            ? "bg-accent-soft text-accent-ink"
                            : row.status === "ERROR"
                              ? "bg-danger-soft text-danger-ink"
                              : "bg-warn-soft text-warn-ink"
                        }`}
                      >
                        {STATUS_LABELS[row.status] ?? row.status}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-ink-soft" dir="ltr">
                      {fa(row.totalTokens)}
                    </td>
                    <td className="px-3.5 py-3 text-muted" dir="ltr">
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
