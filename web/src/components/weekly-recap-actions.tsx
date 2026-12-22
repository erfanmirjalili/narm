"use client";

import { useState } from "react";
import { DownloadIcon, ShareIcon, SparklesIcon } from "@/components/icons";

export function WeeklyRecapActions({ summaryText }: { summaryText: string }) {
  const [status, setStatus] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summaryText);
      setStatus("خلاصهٔ هفته کپی شد.");
    } catch {
      setStatus("کپی خودکار ممکن نشد؛ متن خلاصه را از پایین صفحه بردار.");
    }
  }

  async function shareCard() {
    setSharing(true);
    setStatus(null);
    try {
      const response = await fetch("/recap/card?format=square", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("card");
      const blob = await response.blob();
      const file = new File([blob], "narm-weekly-recap.png", {
        type: blob.type || "image/png",
      });
      if (
        typeof navigator.share !== "function" ||
        !navigator.canShare?.({ files: [file] })
      ) {
        await navigator.clipboard.writeText(summaryText);
        setStatus("اشتراک فایل در این مرورگر ممکن نشد؛ خلاصهٔ متنی هفته کپی شد.");
        return;
      }
      await navigator.share({
        files: [file],
        title: "هفتهٔ من در نارم",
        text: "کارت هفتهٔ من در نارم",
      });
      setStatus("کارت هفته به اشتراک گذاشته شد.");
    } catch (error) {
      if ((error as Error)?.name === "AbortError") {
        setStatus(null);
      } else {
        setStatus(
          "اشتراک مستقیم فایل در این مرورگر ممکن نشد؛ از دکمهٔ دانلود استفاده کن.",
        );
      }
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <a
          href="/recap/card?format=square&download=1"
          data-testid="recap-download-square"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
        >
          <DownloadIcon className="size-4" />
          دانلود کارت مربع
        </a>
        <a
          href="/recap/card?format=story&download=1"
          data-testid="recap-download-story"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
        >
          <DownloadIcon className="size-4" />
          دانلود استوری
        </a>
        <button
          type="button"
          onClick={shareCard}
          disabled={sharing}
          data-testid="recap-share"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-accent/35 bg-accent-soft px-4 py-2.5 text-xs font-bold text-accent-ink transition hover:border-accent/55 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <ShareIcon className="size-4" />
          {sharing ? "در حال آماده‌سازی…" : "اشتراک‌گذاری کارت"}
        </button>
        <button
          type="button"
          onClick={copySummary}
          data-testid="recap-copy"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
        >
          <ShareIcon className="size-4" />
          کپی خلاصهٔ هفته
        </button>
      </div>

      {status ? (
        <p
          role="status"
          className="flex items-center gap-1.5 rounded-xl bg-surface-2 px-3 py-2 text-xs text-ink-soft ring-1 ring-inset ring-line"
        >
          <SparklesIcon className="size-3.5 shrink-0 text-brand" />
          {status}
        </p>
      ) : null}

      <p className="text-xs leading-6 text-muted">
        کارت فقط وقتی خودت دانلود یا به اشتراک بگذاری از دستگاهت خارج می‌شود؛
        چیزی خودکار عمومی نمی‌شود و لینک عمومی ساخته نمی‌شود.
      </p>
    </div>
  );
}
