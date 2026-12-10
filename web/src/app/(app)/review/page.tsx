import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/guards";
import { getReviewSelection } from "@/server/db/review";
import { ReviewRunner } from "@/components/review-runner";

export const metadata: Metadata = {
  title: "مرور اشتباه‌ها",
};

export default async function ReviewPage() {
  const user = await requireUser("/review");
  const selection = await getReviewSelection(user.id);

  if (selection.questions.length < selection.minQuestions) {
    return (
      <div className="space-y-6">
        <header className="space-y-2">
          <p className="text-xs font-semibold tracking-widest text-brand">مرور</p>
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">مرور اشتباه‌ها</h1>
          <p className="max-w-2xl text-sm leading-7 text-muted">
            وقتی چند سؤال را اشتباه پاسخ بدهی، همین‌جا می‌توانی با یک مرور کوتاه آن‌ها
            را تثبیت کنی.
          </p>
          <Link
            href="/dashboard"
            className="inline-block text-sm font-medium text-brand-ink transition hover:text-brand"
          >
            بازگشت به پیشرفت من ←
          </Link>
        </header>

        <section className="rounded-3xl border border-dashed border-line-strong bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-ink">
            هنوز سؤال کافی برای مرور نداری.
          </p>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-7 text-muted">
            برای شروع مرور، دست‌کم {selection.minQuestions} سؤال را در{" "}
            {selection.windowDays} روز گذشته اشتباه پاسخ بده. الان{" "}
            {selection.eligibleCount} سؤال واجد شرایط داری.
          </p>
          <Link
            href="/courses"
            className="mt-5 inline-block rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            رفتن به دوره‌ها
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-widest text-brand">مرور</p>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">مرور اشتباه‌ها</h1>
        <p className="max-w-2xl text-sm leading-7 text-muted">
          {selection.questions.length} سؤال از اشتباه‌های {selection.windowDays} روز گذشته.
          هر سؤال فقط یک بار XP مرور می‌دهد؛ بعد از آن می‌توانی برای تمرین دوباره مرور
          کنی.
        </p>
        <Link
          href="/dashboard"
          className="inline-block text-sm font-medium text-brand-ink transition hover:text-brand"
        >
          بازگشت به پیشرفت من ←
        </Link>
      </header>

      <ReviewRunner
        questions={selection.questions}
        windowDays={selection.windowDays}
      />
    </div>
  );
}
