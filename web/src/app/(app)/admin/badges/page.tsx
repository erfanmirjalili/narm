import type { Metadata } from "next";
import Link from "next/link";
import { AwardIcon, ChartIcon } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { formatFaNumber } from "@/domain/format";
import { requireRole } from "@/server/auth/guards";
import { getAdminBadgeAudit } from "@/server/services/badge-audit";

export const metadata: Metadata = {
  title: "ممیزی نشان‌ها",
};

export default async function AdminBadgesPage() {
  await requireRole("ADMIN", "/admin/badges");
  const audit = await getAdminBadgeAudit();
  const { rows, summary } = audit;

  return (
    <div className="space-y-8" data-testid="admin-badge-audit">
      <PageHeader
        eyebrow="پنل مدیر · ممیزی"
        icon={AwardIcon}
        title="ممیزی نشان‌ها"
        description="این صفحه تعریف نشان‌ها را اعتبارسنجی می‌کند و برای هر نشان نشان می‌دهد چند نفر آن را گرفته‌اند، چند نفر الان شرایطش را دارند و چند اعطای ثبت‌نشده باقی مانده است. هیچ نشانی اعطا یا حذف نمی‌شود."
        actions={
          <Link
            href="/admin/analytics"
            className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            بازگشت به تحلیل
            <span aria-hidden="true">←</span>
          </Link>
        }
      />

      <p
        data-testid="admin-badge-caveat"
        className="rounded-2xl border border-line bg-surface-2/45 px-4 py-3 text-xs leading-6 text-muted"
      >
        {audit.caveat}
      </p>

      <section aria-labelledby="admin-badge-summary-title" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <h2 id="admin-badge-summary-title" className="sr-only">
          خلاصهٔ ممیزی نشان‌ها
        </h2>
        {[
          {
            label: "کل نشان‌های تعریف‌شده",
            value: formatFaNumber(summary.total),
            testId: "admin-badge-total",
            tone: "bg-brand-soft text-brand-ink",
          },
          {
            label: "نشان‌های فعال",
            value: formatFaNumber(summary.active),
            testId: "admin-badge-active",
            tone: "bg-accent-soft text-accent-ink",
          },
          {
            label: "تعریف نامعتبر",
            value: formatFaNumber(summary.invalid),
            testId: "admin-badge-invalid",
            tone: "bg-danger-soft text-danger-ink",
          },
          {
            label: "اعطاهای ثبت‌نشده",
            value: formatFaNumber(summary.missingAwards),
            testId: "admin-badge-missing",
            tone: "bg-warn-soft text-warn-ink",
          },
          {
            label: "کاربران بررسی‌شده",
            value: formatFaNumber(summary.learners),
            testId: "admin-badge-learners",
            tone: "bg-surface-2 text-ink-soft",
          },
        ].map((card) => (
          <div
            key={card.testId}
            data-testid={card.testId}
            className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">{card.label}</p>
              <span
                className={`grid size-8 place-items-center rounded-xl ring-1 ring-inset ring-current/15 ${card.tone}`}
              >
                <ChartIcon className="size-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold text-ink">{card.value}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="admin-badge-table-title" className="space-y-3">
        <SectionHeader
          id="admin-badge-table-title"
          title="کاتالوگ نشان‌ها و اعطاها"
          meta={`${formatFaNumber(summary.eligibleNow)} مورد شرایط فعلی · فقط خواندنی`}
        />

        {rows.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted shadow-card">
            هنوز نشانی در کاتالوگ تعریف نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-[2rem] border border-line bg-surface shadow-card">
            <table className="w-full min-w-[54rem] text-sm">
              <thead className="bg-surface-2/70 text-[11px] text-muted">
                <tr>
                  <th className="px-4 py-3 text-start font-bold">نشان</th>
                  <th className="px-4 py-3 text-start font-bold">شرط و آستانه</th>
                  <th className="px-4 py-3 text-start font-bold">وضعیت تعریف</th>
                  <th className="px-4 py-3 text-start font-bold">گرفته‌اند</th>
                  <th className="px-4 py-3 text-start font-bold">الان واجد شرایط</th>
                  <th className="px-4 py-3 text-start font-bold">اعطای ثبت‌نشده</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => (
                  <tr
                    key={row.code}
                    data-testid={`admin-badge-row-${row.code}`}
                    data-valid={row.valid ? "true" : "false"}
                    className="align-top transition hover:bg-surface-2/40"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-ink">{row.title}</p>
                      <p className="mt-1 text-[11px] text-muted" dir="ltr">
                        {row.code}
                      </p>
                      {!row.active ? (
                        <span className="mt-1.5 inline-block rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-muted ring-1 ring-inset ring-line">
                          غیرفعال
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 text-xs leading-6 text-ink-soft">
                      {row.criteriaLabel && row.target !== null ? (
                        <>
                          {row.criteriaLabel} ≥ {formatFaNumber(row.target)}
                        </>
                      ) : (
                        <span className="text-danger-ink">داده نامعتبر</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs leading-6">
                      {row.valid ? (
                        <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-bold text-accent-ink ring-1 ring-inset ring-accent/25">
                          معتبر
                        </span>
                      ) : (
                        <div className="space-y-1">
                          <span className="inline-block rounded-full bg-danger-soft px-2.5 py-1 text-[11px] font-bold text-danger-ink ring-1 ring-inset ring-danger/25">
                            نامعتبر
                          </span>
                          {row.issues.map((issue) => (
                            <p key={issue} className="text-[11px] leading-5 text-danger-ink">
                              {issue}
                            </p>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-ink-soft" dir="ltr">
                      {formatFaNumber(row.earnedCount)}
                    </td>
                    <td className="px-4 py-3.5 text-ink-soft" dir="ltr">
                      {formatFaNumber(row.eligibleNowCount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`font-bold ${
                          row.missingAwardCount > 0
                            ? "text-warn-ink"
                            : "text-muted"
                        }`}
                      >
                        {formatFaNumber(row.missingAwardCount)}
                      </span>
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
