"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { logoutAction } from "@/server/actions/auth";
import type { CurrentUser } from "@/server/auth/guards";
import { ProgressBar } from "@/components/progress-bar";
import { ChevronDownIcon, LogOutIcon } from "@/components/icons";
import { xpForLevel, xpToNextLevel } from "@/domain/gamification/rules";
import { avatarFor } from "@/domain/settings/options";

const roleLabels: Record<CurrentUser["role"], string> = {
  LEARNER: "یادگیرنده",
  TEACHER: "معلم",
  ADMIN: "مدیر",
};

export function AccountMenu({ user }: { user: CurrentUser }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const displayName = user.name?.trim() || user.email.split("@")[0];
  const avatar = avatarFor(user.avatar);
  const nextLevelXp = xpForLevel(user.level + 1);
  const span = Math.max(1, xpToNextLevel(user.xp));
  const earned = Math.max(0, user.xp - xpForLevel(user.level));
  const percent = Math.round((Math.min(earned, span) / span) * 100);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="منوی حساب کاربری"
        aria-haspopup="true"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-line bg-surface p-1 pe-2 text-sm transition hover:border-line-strong hover:bg-surface-2"
      >
        <span
          className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-sm"
          aria-hidden="true"
        >
          {avatar.glyph}
        </span>
        <span className="hidden max-w-28 truncate font-semibold text-ink sm:block">
          {displayName}
        </span>
        {user.role !== "LEARNER" ? (
          <span className="hidden rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand-ink sm:inline">
            {roleLabels[user.role]}
          </span>
        ) : null}
        <ChevronDownIcon
          className={`size-3.5 text-muted transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <div className="absolute end-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
          <div className="border-b border-line p-4">
            <div className="flex items-center gap-3">
              <span
                className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-lg"
                aria-hidden="true"
              >
                {avatar.glyph}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{displayName}</p>
                <p className="truncate text-[11px] text-muted" dir="ltr">
                  {user.email}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
              <span className="rounded-full bg-brand-soft px-2 py-0.5 font-semibold text-brand-ink">
                {roleLabels[user.role]}
              </span>
              {user.role !== "ADMIN" ? (
                <span className="text-muted">
                  سطح {user.level} · {user.xp} XP
                </span>
              ) : null}
            </div>

            {user.role !== "ADMIN" ? (
              <>
                <div className="mt-2">
                  <ProgressBar value={percent} size="sm" label="پیشرفت تا سطح بعد" />
                </div>
                <p className="mt-1.5 text-[11px] text-muted">
                  {Math.max(0, nextLevelXp - user.xp)} XP تا سطح {user.level + 1}
                </p>
                {user.streak > 0 ? (
                  <p className="mt-1 text-[11px] font-semibold text-warn-ink">
                    🔥 {user.streak} روز پیاپی
                  </p>
                ) : null}
              </>
            ) : null}
          </div>

          <div className="p-1.5">
            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              تنظیمات حساب
            </Link>
            {user.role !== "ADMIN" ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  پیشرفت من
                </Link>
                <Link
                  href="/placement"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  تعیین سطح
                </Link>
                <Link
                  href="/review"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  مرور اشتباه‌ها
                </Link>
                <Link
                  href="/achievements"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  دستاوردها
                </Link>
                <Link
                  href="/friends"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  دوستان
                </Link>
                <Link
                  href="/leaderboard"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  لیدربورد هفتگی
                </Link>
              </>
            ) : null}
            {user.role === "TEACHER" || user.role === "ADMIN" ? (
              <Link
                href="/teacher/courses"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
              >
                پنل معلم
              </Link>
            ) : null}
            {user.role === "ADMIN" ? (
              <>
                <Link
                  href="/admin/moderation"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  صف بازبینی
                </Link>
                <Link
                  href="/admin/ai-usage"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  مصرف AI
                </Link>
                <Link
                  href="/admin/analytics"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  تحلیل یادگیری
                </Link>
              </>
            ) : null}
            <Link
              href="/courses"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              دوره‌های من
            </Link>
          </div>

          <form action={logoutAction} className="border-t border-line p-1.5">
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-danger-ink transition hover:bg-danger-soft"
            >
              <LogOutIcon className="size-4" />
              خروج از حساب
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
