"use client";

import { useState } from "react";
import {
  CopyIcon,
  DownloadIcon,
  ShareIcon,
  SparklesIcon,
} from "@/components/icons";

type ArenaShareActionsProps = {
  resultPath: string;
  storyPath: string;
  squarePath: string;
  ogPath: string;
  title: string;
  text: string;
};

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // Older browsers or denied clipboard permission: use a temporary field.
    try {
      const field = document.createElement("textarea");
      field.value = value;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      const copied = document.execCommand("copy");
      field.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

export function ArenaShareActions({
  resultPath,
  storyPath,
  squarePath,
  ogPath,
  title,
  text,
}: ArenaShareActionsProps) {
  const [status, setStatus] = useState("");

  function absoluteResultUrl(): string {
    return new URL(resultPath, window.location.origin).toString();
  }

  async function copyLink() {
    const copied = await copyText(absoluteResultUrl());
    setStatus(
      copied
        ? "لینک نتیجه کپی شد."
        : "کپی خودکار نشد؛ لینک را از نوار آدرس بردار.",
    );
  }

  async function shareResult() {
    const url = absoluteResultUrl();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        setStatus("پنجرهٔ اشتراک‌گذاری باز شد.");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          setStatus("");
          return;
        }
      }
    }
    await copyLink();
  }

  return (
    <section
      aria-labelledby="arena-share"
      data-testid="arena-share"
      className="relative mt-4 overflow-hidden rounded-[1.75rem] border border-line bg-surface p-4 shadow-card sm:mt-5 sm:rounded-[2rem] sm:p-6"
    >
      <div
        aria-hidden="true"
        className="dot-grid pointer-events-none absolute inset-0 opacity-20"
      />
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
              <ShareIcon className="size-4" />
            </span>
            <div>
              <h2 id="arena-share" className="text-sm font-bold text-ink">
                نتیجه‌ات را به اشتراک بگذار
              </h2>
              <p className="text-xs text-muted">
                لینک عمومی است و فقط انتخاب‌های تو را بازسازی می‌کند.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-muted">
            <SparklesIcon className="size-3" />
            بدون ذخیره در حساب
          </span>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-brand px-4 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            <CopyIcon className="size-4" />
            کپی لینک نتیجه
          </button>
          <button
            type="button"
            onClick={shareResult}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-bold text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            <ShareIcon className="size-4" />
            اشتراک‌گذاری نتیجه
          </button>
        </div>

        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <a
            href={storyPath}
            download
            className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-3 py-2.5 text-xs font-bold text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            <DownloadIcon className="size-3.5" />
            دانلود استوری
          </a>
          <a
            href={squarePath}
            download
            className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-3 py-2.5 text-xs font-bold text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            <DownloadIcon className="size-3.5" />
            دانلود مربع
          </a>
          <a
            href={ogPath}
            download
            className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-3 py-2.5 text-xs font-bold text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            <DownloadIcon className="size-3.5" />
            کارت Open Graph
          </a>
        </div>

        <p
          role="status"
          aria-live="polite"
          className="mt-2 min-h-5 text-center text-xs font-semibold text-accent-ink"
        >
          {status}
        </p>
      </div>
    </section>
  );
}
