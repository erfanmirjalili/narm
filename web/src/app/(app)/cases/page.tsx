import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CasesRunner } from "@/components/cases-runner";
import { LayersIcon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { isFeatureEnabled } from "@/lib/features";
import { requireUser } from "@/server/auth/guards";
import { getCaseDetail, getCasesPageData } from "@/server/db/cases";

export const metadata: Metadata = {
  title: "پرونده‌های اشتباه",
};

type CasesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function single(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function CasesPage({ searchParams }: CasesPageProps) {
  const user = await requireUser("/cases");
  if (!isFeatureEnabled("caseFiles")) notFound();

  const params = await searchParams;
  const caseParam = single(params.case);
  const questionParam = single(params.question);
  const createHint = single(params.create) === "1";
  const now = new Date();

  const data = await getCasesPageData(user.id, now, questionParam ?? null);
  let detail = caseParam
    ? await getCaseDetail(user.id, caseParam, now)
    : null;
  if (!detail && data.active[0]) {
    detail = await getCaseDetail(user.id, data.active[0].id, now);
  }

  const focusedCandidate = questionParam
    ? data.candidates.find((candidate) => candidate.id === questionParam)
    : undefined;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="پرونده‌ها"
        icon={LayersIcon}
        title="اشتباه، پرونده می‌شود"
        description="هر اشتباه را در سه مرحله بررسی کن: علت، اصلاح، و تأیید با فاصله. فقط بستن پرونده ۱۲ XP دارد؛ هر سؤال فقط یک بار پاداش می‌دهد و سقف روزانه هم اعمال می‌شود. حداکثر ۳ پروندهٔ فعال هم‌زمان داری."
        actions={
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            بازگشت به پیشرفت من
            <span aria-hidden="true">←</span>
          </Link>
        }
      />

      {createHint && focusedCandidate ? (
        <aside className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm text-brand-ink">
          <p className="leading-7">
            اشتباه انتخاب‌شده از کوییز آمادهٔ پرونده شدن است:{" "}
            <strong className="text-ink">{focusedCandidate.prompt}</strong>
          </p>
          <a
            href="#case-candidates-title"
            className="shrink-0 rounded-xl bg-brand px-3 py-2 text-xs font-bold text-on-brand transition hover:bg-brand-strong"
          >
            رفتن به ساخت پرونده
          </a>
        </aside>
      ) : null}

      <CasesRunner
        initialData={data}
        initialDetail={detail}
        focusQuestionId={questionParam ?? null}
        timeZone={user.timeZone}
      />
    </div>
  );
}
