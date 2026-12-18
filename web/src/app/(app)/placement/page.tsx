import type { Metadata } from "next";
import Link from "next/link";
import { TargetIcon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth/guards";
import { getPlacementView } from "@/server/db/placement";
import {
  PlacementRunner,
  type PlacementViewData,
} from "@/components/placement-runner";

export const metadata: Metadata = {
  title: "تعیین سطح",
};

export default async function PlacementPage() {
  const user = await requireUser("/placement");
  const view = await getPlacementView(user.id);

  const initial: PlacementViewData = {
    status: view.status,
    answeredCount: view.answeredCount,
    totalQuestions: view.totalQuestions,
    currentQuestion: view.currentQuestion,
    result: view.result
      ? {
          ...view.result,
          completedAt: view.result.completedAt?.toISOString() ?? null,
        }
      : null,
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="تعیین سطح"
        icon={TargetIcon}
        title="نقطهٔ شروع مناسب را پیدا کن"
        description="این آزمون اختیاری است. هر وقت بخواهی می‌توانی رد کنی، نیمه‌کاره رها کنی و بعداً ادامه بدهی. پیشنهاد نهایی هیچ درسی را قفل نمی‌کند."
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

      <PlacementRunner initial={initial} />
    </div>
  );
}
