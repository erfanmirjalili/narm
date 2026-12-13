"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { logoutAction } from "@/server/actions/auth";
import type { CurrentUser } from "@/server/auth/guards";
import { AwardIcon, ChevronDownIcon, LogOutIcon, SettingsIcon } from "@/components/icons";
import { AvatarArt } from "@/components/avatar-art";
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
          className="grid size-7 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-brand via-brand-strong to-brand-ink"
          aria-hidden="true"
        >
          <AvatarArt avatar={avatar.key} className="size-7" />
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
        <div
          data-testid="account-menu"
          className="absolute end-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
        >
          <div className="border-b border-line p-4">
            <div className="flex items-center gap-3">
              <span
                className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-brand via-brand-strong to-brand-ink"
                aria-hidden="true"
              >
                <AvatarArt avatar={avatar.key} className="size-10" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{displayName}</p>
                <p className="truncate text-[11px] text-muted" dir="ltr">
                  {user.email}
                </p>
              </div>
            </div>

            <div className="mt-3">
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-ink">
                {roleLabels[user.role]}
              </span>
            </div>
          </div>

          <div className="space-y-1 p-1.5">
            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              <SettingsIcon className="size-4 text-muted" />
              تنظیمات حساب
            </Link>
            <Link
              href="/achievements"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              <AwardIcon className="size-4 text-muted" />
              دستاوردها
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
