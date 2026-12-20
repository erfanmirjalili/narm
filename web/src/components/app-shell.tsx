"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { AccountMenu } from "@/components/account-menu";
import { AvatarArt } from "@/components/avatar-art";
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
import { avatarFor } from "@/domain/settings/options";
import type { CurrentUser } from "@/server/auth/guards";

type NavIcon = ComponentType<{ className?: string }>;

type NavLink = {
  href: string;
  label: string;
  match: (path: string) => boolean;
  icon: NavIcon;
};

type NavGroup = {
  label: string;
  links: NavLink[];
};

function navGroupsForRole(
  role: CurrentUser["role"],
  options: { caseFilesEnabled: boolean },
): NavGroup[] {
  const courses: NavLink = {
    href: "/courses",
    label: "دوره‌ها",
    match: (path) => path.startsWith("/courses"),
    icon: BookIcon,
  };
  const teacherPanel: NavLink = {
    href: "/teacher/courses",
    label: "پنل معلم",
    match: (path) => path.startsWith("/teacher"),
    icon: LayersIcon,
  };

  if (role === "ADMIN") {
    return [
      {
        label: "فضای کاری",
        links: [
          courses,
          teacherPanel,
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
        ],
      },
    ];
  }

  const learning: NavLink[] = [
    courses,
    ...(role === "TEACHER" ? [teacherPanel] : []),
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
    ...(options.caseFilesEnabled
      ? [
          {
            href: "/cases",
            label: "پرونده‌ها",
            match: (path: string) => path.startsWith("/cases"),
            icon: LayersIcon,
          },
        ]
      : []),
  ];

  const motivation: NavLink[] = [
    {
      href: "/leaderboard",
      label: "لیدربورد",
      match: (path) => path === "/leaderboard",
      icon: TrophyIcon,
    },
    {
      href: "/friends",
      label: "دوستان",
      match: (path) => path === "/friends",
      icon: UsersIcon,
    },
    {
      href: "/pet",
      label: "پت من",
      match: (path) => path === "/pet",
      icon: PawIcon,
    },
  ];

  return [
    { label: "یادگیری", links: learning },
    { label: "انگیزه و همراه", links: motivation },
  ];
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/courses"
      aria-label="نارم — دوره‌ها"
      className="group flex items-center gap-2.5"
    >
      <span className="relative grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-sm transition motion-safe:group-hover:-rotate-3 motion-safe:group-hover:scale-105">
        <BrandMark className="size-5" />
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -end-0.5 size-2 rounded-full bg-accent ring-2 ring-canvas"
        />
      </span>
      {!compact ? (
        <span className="text-lg font-black tracking-tight text-ink">نارم</span>
      ) : null}
    </Link>
  );
}

function NavItems({
  groups,
  pathname,
  onNavigate,
}: {
  groups: NavGroup[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-3 text-[10px] font-bold tracking-[0.18em] text-muted">
            {group.label}
          </p>
          <ul className="space-y-1">
            {group.links.map((link) => {
              const active = link.match(pathname);
              const Icon = link.icon;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition ${
                      active
                        ? "bg-brand-soft text-brand-ink shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--primary)_28%,transparent)]"
                        : "text-ink-soft hover:bg-surface-2 hover:text-ink"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-8 shrink-0 place-items-center rounded-xl transition ${
                        active
                          ? "bg-gradient-to-br from-brand to-brand-ink text-on-brand shadow-sm"
                          : "bg-surface-2 text-muted group-hover:bg-surface-3 group-hover:text-ink"
                      }`}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="truncate">{link.label}</span>
                    {active ? (
                      <span
                        aria-hidden="true"
                        className="absolute -end-3 top-1/2 h-7 w-1 -translate-y-1/2 rounded-s-full bg-brand"
                      />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function RailProfile({ user }: { user: CurrentUser }) {
  const displayName = user.name?.trim() || user.email.split("@")[0];
  const avatar = avatarFor(user.avatar);
  const roleLabel =
    user.role === "TEACHER" ? "معلم" : user.role === "ADMIN" ? "مدیر" : "یادگیرنده";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-surface-2 to-surface p-3.5">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-6 -top-8 size-24 rounded-full bg-brand/20 blur-2xl"
      />
      <div className="relative flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink ring-2 ring-surface"
        >
          <AvatarArt avatar={avatar.key} className="size-10" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink">{displayName}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
            <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand-ink">
              سطح {user.level}
            </span>
            <span>{roleLabel}</span>
          </p>
        </div>
      </div>
      <div className="relative mt-3">
        <XpBar xp={user.xp} level={user.level} size="full" />
      </div>
    </div>
  );
}

export function AppShell({
  user,
  children,
  caseFilesEnabled = true,
}: {
  user: CurrentUser;
  children: ReactNode;
  caseFilesEnabled?: boolean;
}) {
  const pathname = usePathname() ?? "";
  const groups = navGroupsForRole(user.role, { caseFilesEnabled });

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
      <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/80 backdrop-blur-xl">
        <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-5">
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
          {isLessonPage ? (
            <span className="ms-1 hidden items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-2.5 py-1 text-[11px] font-bold text-brand-ink md:inline-flex">
              <TargetIcon className="size-3.5" />
              حالت تمرکز
            </span>
          ) : null}

          <div className="ms-auto flex items-center gap-1.5 sm:gap-2">
            {user.streak > 0 ? (
              <span
                title={`${user.streak} روز پیاپی`}
                className="hidden h-9 items-center gap-1.5 rounded-full border border-warn/30 bg-warn-soft px-3 text-xs font-bold text-warn-ink sm:inline-flex"
              >
                <span aria-hidden="true" className="text-base leading-none">
                  🔥
                </span>
                <span className="tabular-nums">{user.streak}</span>
              </span>
            ) : null}
            <div
              data-testid="header-xp"
              className="hidden rounded-2xl border border-line bg-surface/80 px-3 py-1.5 lg:block"
            >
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
          className="fixed bottom-0 start-0 top-16 z-30 hidden w-64 flex-col border-e border-line bg-surface/90 backdrop-blur-xl lg:flex"
        >
          <div className="p-3 pb-1">
            <RailProfile user={user} />
          </div>
          <nav aria-label="ناوبری اصلی" className="flex-1 overflow-y-auto p-3">
            <NavItems groups={groups} pathname={pathname} />
          </nav>
          <div className="m-3 mt-0 rounded-2xl border border-dashed border-line-strong bg-surface-2/60 p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-ink">
              <span className="grid size-7 place-items-center rounded-lg bg-brand-soft text-brand-ink">
                <BoltIcon className="size-3.5" />
              </span>
              هر روز یک قدم
            </div>
            <p className="mt-2 text-[11px] leading-5 text-muted">
              یک کوییز کوتاه امروز، مسیر فردا را روشن‌تر می‌کند.
            </p>
          </div>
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
            className="absolute inset-y-0 start-0 flex w-[min(21rem,88vw)] flex-col border-e border-line bg-surface shadow-pop motion-safe:animate-[drawer-in_180ms_ease-out]"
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
            <div className="px-3 pt-3">
              <RailProfile user={user} />
            </div>
            <nav aria-label="ناوبری موبایل" className="flex-1 overflow-y-auto p-3">
              <NavItems
                groups={groups}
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
