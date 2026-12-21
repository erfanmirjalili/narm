import type { Metadata } from "next";
import Link from "next/link";
import { SparklesIcon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth/guards";
import { getReviewSelection } from "@/server/db/review";
import { ReviewRunner } from "@/components/review-runner";

export const metadata: Metadata = {
  title: "مرور اشتباه‌ها",
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

export default async function ReviewPage() {
  const user = await requireUser("/review");
  const selection = await getReviewSelection(user.id);
  const backLink = (
    <Link
      href="/dashboard"
      className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
    >
      بازگشت به پیشرفت من
      <span aria-hidden="true">←</span>
    </Link>
  );

  if (selection.questions.length < selection.minQuestions) {
    return (
      <div className="space-y-7">
        <PageHeader
          eyebrow="مرور"
          icon={SparklesIcon}
          title="مرور اشتباه‌ها"
          description="وقتی چند سؤال را اشتباه پاسخ بدهی، همین‌جا می‌توانی با یک مرور کوتاه آن‌ها را تثبیت کنی."
          actions={backLink}
        />

        <section className="relative overflow-hidden rounded-[2rem] border border-dashed border-line-strong bg-surface p-8 text-center shadow-card sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-16 -top-20 size-52 rounded-full bg-brand/10 blur-3xl"
          />
          <span className="relative mx-auto grid size-16 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/25">
            <SparklesIcon className="size-7" />
          </span>
          <p className="relative mt-4 text-base font-bold text-ink">
            هنوز سؤال کافی برای مرور نداری.
          </p>
          <p className="relative mx-auto mt-2 max-w-xl text-sm leading-7 text-muted">
            برای شروع مرور، دست‌کم {fa(selection.minQuestions)} سؤال را در{" "}
            {fa(selection.windowDays)} روز گذشته اشتباه پاسخ بده. الان{" "}
            {fa(selection.eligibleCount)} سؤال واجد شرایط داری.
          </p>

          <div className="relative mx-auto mt-5 flex max-w-md items-center justify-center gap-2">
            {Array.from({ length: selection.minQuestions }, (_, index) => (
              <span
                key={index}
                aria-hidden="true"
                className={`h-2 flex-1 rounded-full ${
 index < selection.eligibleCount
 ? "bg-gradient-to-l from-brand to-accent"
 : "bg-surface-3"
 }`}
              />
            ))}
          </div>

          <Link
            href="/courses"
            className="relative mt-6 inline-flex items-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            رفتن به دوره‌ها
            <span aria-hidden="true">←</span>
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="مرور"
        icon={SparklesIcon}
        title="مرور اشتباه‌ها"
        description={
          <>
            {fa(selection.questions.length)} سؤال از اشتباه‌های {fa(selection.windowDays)} روز
            گذشته. {fa(selection.dueCount)} سؤال امروز موعد مرور فاصله‌دار دارد و بقیه برای
            تمرین آزادند؛ هر سؤال فقط یک بار XP مرور می‌دهد.
          </>
        }
        actions={backLink}
      />

      <ReviewRunner
        questions={selection.questions}
        windowDays={selection.windowDays}
        dueCount={selection.dueCount}
      />
    </div>
  );
}
