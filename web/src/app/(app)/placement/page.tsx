import type { Metadata } from "next";
import Link from "next/link";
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
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-widest text-brand">تعیین سطح</p>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">
          نقطهٔ شروع مناسب را پیدا کن
        </h1>
        <p className="max-w-2xl text-sm leading-7 text-muted">
          این آزمون اختیاری است. هر وقت بخواهی می‌توانی رد کنی، نیمه‌کاره رها کنی و بعداً
          ادامه بدهی. پیشنهاد نهایی هیچ درسی را قفل نمی‌کند.
        </p>
        <Link
          href="/dashboard"
          className="inline-block text-sm font-medium text-brand-ink transition hover:text-brand"
        >
          بازگشت به پیشرفت من ←
        </Link>
      </header>

      <PlacementRunner initial={initial} />
    </div>
  );
}
