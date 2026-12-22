"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "@/components/icons";

export function CopyLinkButton({ value }: { value: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={copy}
        data-testid="copy-invite-link"
        className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-brand/30 bg-brand-soft px-4 py-2.5 text-xs font-bold text-brand-ink shadow-sm transition hover:border-brand/50 hover:bg-brand-soft/70"
      >
        {status === "copied" ? (
          <CheckIcon className="size-4" />
        ) : (
          <CopyIcon className="size-4" />
        )}
        {status === "copied" ? "کپی شد" : "کپی لینک"}
      </button>
      {status === "failed" ? (
        <span role="alert" className="text-[11px] text-danger-ink">
          کپی خودکار ممکن نشد؛ لینک را دستی انتخاب و کپی کن.
        </span>
      ) : null}
    </div>
  );
}
