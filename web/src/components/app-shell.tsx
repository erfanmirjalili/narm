"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { AccountMenu } from "@/components/account-menu";
import { BrandMark } from "@/components/brand-mark";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { XpBar } from "@/components/xp-bar";
import {
  BoltIcon,
  BookIcon,
  ChartIcon,
  CheckIcon,
  LayersIcon,
  MenuIcon,
  PawIcon,
  SparklesIcon,
  TargetIcon,
  TrophyIcon,
  UsersIcon,
  XIcon,
} from "@/components/icons";
import type { CurrentUser } from "@/server/auth/guards";

type NavIcon = ComponentType<{ className?: string }>;

type NavLink = {
  href: string;
  label: string;
  match: (path: string) => boolean;
  icon: NavIcon;
};

/**
 * Main navigation for every signed-in surface.
 *
 * Only the menu links live in the rail; identity, XP/level, theme and the
 * account menu stay in the top header. The app is RTL, so the rail sits on the
 * inline-start edge (the right side of the screen). On desktop it can be
 * collapsed from the header; below `lg` the same links live in a right-side
 * drawer opened from the compact header.
 */
function linksForRole(role: CurrentUser["role"]): NavLink[] {
  const courses: NavLink = {
    href: "/courses",
    label: "دوره‌ها",
    match: (path) => path.startsWith("/courses"),
    icon: BookIcon,
  };

  if (role === "ADMIN") {
    return [
      courses,
      {
        href: "/teacher/courses",
        label: "پنل معلم",
        match: (path) => path.startsWith("/teacher"),
        icon: LayersIcon,
      },
      {
        href: "/admin/moderation",
        label: "بازبینی",
        match: (path) => path.startsWith("/admin/moderation"),
        icon: CheckIcon,
      },
      {
        href: "/admin/ai-usage",
        label: "مصرف AI",
        match: (path) => path.startsWith("/admin/ai-usage"),
        icon: BoltIcon,
      },
      {
        href: "/admin/analytics",
        label: "تحلیل",
        match: (path) => path.startsWith("/admin/analytics"),
        icon: ChartIcon,
      },
    ];
  }

  return [
    courses,
    ...(role === "TEACHER"
      ? [
          {
            href: "/teacher/courses",
            label: "پنل معلم",
            match: (path: string) => path.startsWith("/teacher"),
            icon: LayersIcon,
          },
        ]
      : []),
    {
      href: "/dashboard",
      label: "پیشرفت من",
      match: (path) => path === "/dashboard",
      icon: TargetIcon,
    },
    {
      href: "/review",
      label: "مرور",
      match: (path) => path === "/review",
      icon: SparklesIcon,
    },
    {
      href: "/friends",
      label: "دوستان",
      match: (path) => path === "/friends",
      icon: UsersIcon,
    },
    {
      href: "/leaderboard",
      label: "لیدربورد",
      match: (path) => path === "/leaderboard",
      icon: TrophyIcon,
    },
    {
      href: "/pet",
      label: "پت من",
      match: (path) => path === "/pet",
      icon: PawIcon,
    },
  ];
}

function Brand() {
  return (
    <Link
      href="/courses"
      aria-label="نارم — دوره‌ها"
      className="group flex items-center gap-2.5"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-sm transition motion-safe:group-hover:scale-105">
        <BrandMark className="size-5" />
      </span>
      <span className="text-lg font-black tracking-tight text-ink">نارم</span>
    </Link>
  );
}

function NavItems({
  links,
  pathname,
  onNavigate,
}: {
  links: NavLink[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <ul className="space-y-1">
      {links.map((link) => {
        const active = link.match(pathname);
        const Icon = link.icon;
        return (
          <li key={link.href}>
            <Link
              href={link.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-brand-soft text-brand-ink"
                  : "text-ink-soft hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <Icon
                className={`size-[18px] shrink-0 ${
                  active
                    ? "text-brand-ink"
                    : "text-muted transition group-hover:text-ink"
                }`}
              />
              <span>{link.label}</span>
              {active ? (
                <span
                  aria-hidden="true"
                  className="ms-auto size-1.5 rounded-full bg-brand"
                />
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: CurrentUser;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const links = linksForRole(user.role);

  // Desktop rail: always open so navigation never hides behind a click. Lesson
  // pages are the one exception — the quiz lives at the bottom of the lesson
  // page, so the rail steps aside for a full-width study/quiz surface.
  // The drawer below `lg` is separate and tied to the route it was opened on,
  // so any navigation (link, back/forward) closes it without a state-writing
  // effect.
  const isLessonPage = /^\/courses\/[^/]+\/lessons\/[^/]+/.test(pathname);
  const showRail = !isLessonPage;
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawerOpen = drawerPath === pathname;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!drawerOpen) return;

    const trigger = triggerRef.current;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerPath(null);
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;

      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      trigger?.focus();
    };
  }, [drawerOpen]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/80 backdrop-blur-xl">
        <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setDrawerPath(pathname)}
            aria-label="باز کردن منو"
            aria-expanded={drawerOpen}
            aria-controls="app-mobile-nav"
            data-testid="app-menu-button"
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition hover:border-line-strong hover:text-ink lg:hidden"
          >
            <MenuIcon className="size-5" />
          </button>
          <Brand />
          <div className="ms-auto flex items-center gap-1.5">
            {user.streak > 0 ? (
              <span
                title={`${user.streak} روز پیاپی`}
                className="hidden h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-bold text-warn-ink sm:inline-flex"
              >
                <span aria-hidden="true" className="text-base leading-none">
                  🔥
                </span>
                <span className="tabular-nums">{user.streak}</span>
              </span>
            ) : null}
            <div data-testid="header-xp" className="hidden lg:block">
              <XpBar xp={user.xp} level={user.level} />
            </div>
            <ThemeSwitcher />
            <AccountMenu user={user} />
          </div>
        </div>
      </header>

      {showRail ? (
        <aside
          id="app-sidebar"
          data-testid="app-sidebar"
          className="fixed bottom-0 start-0 top-16 z-30 hidden w-64 flex-col border-e border-line bg-surface/95 backdrop-blur-xl lg:flex"
        >
          <nav aria-label="ناوبری اصلی" className="flex-1 overflow-y-auto p-3">
            <NavItems links={links} pathname={pathname} />
          </nav>
        </aside>
      ) : null}

      <div
        className={`flex flex-1 flex-col transition-[padding] duration-200 motion-reduce:transition-none ${
          showRail ? "lg:ps-64" : "lg:ps-0"
        }`}
      >
        {children}
      </div>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="بستن منو"
            tabIndex={-1}
            onClick={() => setDrawerPath(null)}
            className="absolute inset-0 cursor-default bg-overlay backdrop-blur-[2px]"
          />
          <div
            id="app-mobile-nav"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="منوی اصلی"
            data-testid="app-mobile-drawer"
            className="absolute inset-y-0 start-0 flex w-[min(20rem,86vw)] flex-col border-e border-line bg-surface shadow-pop motion-safe:animate-[drawer-in_180ms_ease-out]"
          >
            <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line px-4">
              <Brand />
              <button
                ref={closeRef}
                type="button"
                onClick={() => setDrawerPath(null)}
                aria-label="بستن منو"
                className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition hover:border-line-strong hover:text-ink"
              >
                <XIcon className="size-4.5" />
              </button>
            </div>
            <nav aria-label="ناوبری موبایل" className="flex-1 overflow-y-auto p-3">
              <NavItems
                links={links}
                pathname={pathname}
                onNavigate={() => setDrawerPath(null)}
              />
            </nav>
          </div>
        </div>
      ) : null}
    </>
  );
}
