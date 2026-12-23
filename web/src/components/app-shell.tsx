"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { AccountMenu } from "@/components/account-menu";
import { ArchitectureMotif } from "@/components/architecture-motif";
import { BrandMark } from "@/components/brand-mark";
import { PixelPet } from "@/components/pixel-pet";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { XpBar, XpStrip } from "@/components/xp-bar";
import type { PetSpecies, PetStage } from "@/domain/pet";
import { formatFaNumber } from "@/domain/format";
import {
  AwardIcon,
  BoltIcon,
  BookIcon,
  ChartIcon,
  CheckIcon,
  CrownIcon,
  FlameIcon,
  LayersIcon,
  MenuIcon,
  PawIcon,
  SearchIcon,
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

type NavGroup = {
  label: string;
  links: NavLink[];
};

function navGroupsForRole(
  role: CurrentUser["role"],
  options: { caseFilesEnabled: boolean; arenaEnabled: boolean },
): NavGroup[] {
  const courses: NavLink = {
    href: "/courses",
    label: "دوره‌ها",
    match: (path) => path.startsWith("/courses"),
    icon: BookIcon,
  };
  const search: NavLink = {
    href: "/search",
    label: "جست‌وجو",
    match: (path) => path.startsWith("/search"),
    icon: SearchIcon,
  };
  const teacherPanel: NavLink = {
    href: "/teacher/courses",
    label: "پنل معلم",
    match: (path) => path.startsWith("/teacher"),
    icon: LayersIcon,
  };

  if (role === "ADMIN" || role === "TEACHER") {
    return [
      {
        label: "فضای کاری",
        links: [
          courses,
          search,
          teacherPanel,
          ...(role === "ADMIN"
            ? [
                {
                  href: "/admin/moderation",
                  label: "بازبینی",
                  match: (path: string) => path.startsWith("/admin/moderation"),
                  icon: CheckIcon,
                },
                {
                  href: "/admin/ai-usage",
                  label: "مصرف AI",
                  match: (path: string) => path.startsWith("/admin/ai-usage"),
                  icon: BoltIcon,
                },
                {
                  href: "/admin/analytics",
                  label: "تحلیل",
                  match: (path: string) => path.startsWith("/admin/analytics"),
                  icon: ChartIcon,
                },
                {
                  href: "/admin/badges",
                  label: "ممیزی نشان‌ها",
                  match: (path: string) => path.startsWith("/admin/badges"),
                  icon: AwardIcon,
                },
              ]
            : []),
        ],
      },
    ];
  }

  // Four learner-facing groups keep the rail scannable: Learn, Practice,
  // Compete and Me. Every route stays reachable; grouping is the only change.
  const learning: NavLink[] = [
    courses,
    search,
    {
      href: "/dashboard",
      label: "پیشرفت من",
      match: (path) => path === "/dashboard",
      icon: TargetIcon,
    },
    {
      href: "/mastery",
      label: "نقشهٔ تسلط",
      match: (path) => path === "/mastery",
      icon: ChartIcon,
    },
  ];

  const practice: NavLink[] = [
    {
      href: "/review",
      label: "مرور",
      match: (path) => path === "/review",
      icon: SparklesIcon,
    },
    {
      href: "/notebook",
      label: "دفتر اشتباه‌ها",
      match: (path) => path === "/notebook",
      icon: BookIcon,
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

  const compete: NavLink[] = [
    {
      href: "/leaderboard",
      label: "لیدربورد",
      match: (path) => path === "/leaderboard",
      icon: TrophyIcon,
    },
    {
      href: "/league",
      label: "لیگ هفتگی",
      match: (path) => path === "/league",
      icon: CrownIcon,
    },
    {
      href: "/friends",
      label: "دوستان",
      match: (path) => path === "/friends",
      icon: UsersIcon,
    },
    ...(options.arenaEnabled
      ? [
          {
            href: "/arena",
            label: "آرنا",
            match: (path: string) => path.startsWith("/arena"),
            icon: BoltIcon,
          },
        ]
      : []),
  ];

  const me: NavLink[] = [
    {
      href: "/pet",
      label: "پت من",
      match: (path) => path === "/pet",
      icon: PawIcon,
    },
    {
      href: "/portfolio",
      label: "کارنامهٔ شواهد",
      match: (path) => path === "/portfolio",
      icon: AwardIcon,
    },
    {
      href: "/insights",
      label: "بینش یادگیری",
      match: (path) => path === "/insights",
      icon: ChartIcon,
    },
    {
      href: "/calibration",
      label: "اطمینان‌سنجی",
      match: (path) => path === "/calibration",
      icon: TargetIcon,
    },
  ];

  return [
    { label: "یادگیری", links: learning },
    { label: "تمرین", links: practice },
    { label: "رقابت", links: compete },
    { label: "من", links: me },
  ];
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/courses"
      aria-label="نارم — دوره‌ها"
      className="group flex items-center gap-2.5"
    >
      <span className="relative grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-[0_12px_28px_-14px_color-mix(in_srgb,var(--primary)_90%,transparent)] ring-1 ring-inset ring-white/15 transition motion-safe:group-hover:-rotate-3 motion-safe:group-hover:scale-105">
        <BrandMark className="size-5" />
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -end-0.5 size-2.5 rounded-full bg-accent ring-2 ring-canvas"
        />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="text-lg font-bold text-ink">نارم</span>
          <span className="mt-1 hidden text-[11px] font-medium text-muted xl:block">
            میز یادگیری زنده
          </span>
        </span>
      ) : null}
    </Link>
  );
}

const RAIL_PET_SIZE: Record<PetStage, string> = {
  BABY: "h-5 w-5",
  SMALL: "h-6 w-6",
  TEEN: "h-7 w-7",
  ADULT: "h-8 w-8",
  MASTER: "h-8 w-8",
};

function NavLinkItem({
  link,
  active,
  petSpecies,
  petStage,
  onNavigate,
}: {
  link: NavLink;
  active: boolean;
  petSpecies: PetSpecies | null;
  petStage: PetStage | null;
  onNavigate?: () => void;
}) {
  // Prefetch on intent (hover, focus, touch) instead of on viewport entry.
  // Every sidebar link points at a dynamic, DB-backed page; default viewport
  // prefetching made each page load fan out into a dozen layout renders and
  // duplicate auth/user/pet queries before the learner clicked anything.
  const [prefetchOnIntent, setPrefetchOnIntent] = useState(false);
  const Icon = link.icon;

  return (
    <li>
      <Link
        href={link.href}
        prefetch={prefetchOnIntent && !active ? null : false}
        onMouseEnter={() => setPrefetchOnIntent(true)}
        onFocus={() => setPrefetchOnIntent(true)}
        onTouchStart={() => setPrefetchOnIntent(true)}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={`group relative flex min-h-11 items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition [@media(max-height:820px)]:min-h-9 [@media(max-height:820px)]:gap-2 [@media(max-height:820px)]:py-1.5 ${
 active
 ? "bg-gradient-to-l from-brand-soft via-brand-soft/70 to-surface text-brand-ink shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--primary)_28%,transparent)]"
 : "text-ink-soft hover:bg-surface-2 hover:text-ink"
 }`}
      >
        <span
          aria-hidden="true"
          className={`grid size-8 shrink-0 place-items-center rounded-xl transition [@media(max-height:820px)]:size-7 ${
 active
 ? "bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-[0_8px_18px_-10px_color-mix(in_srgb,var(--primary)_90%,transparent)]"
 : "bg-surface-2 text-muted ring-1 ring-inset ring-line-soft group-hover:bg-surface-3 group-hover:text-ink"
 }`}
        >
          {link.href === "/pet" && petSpecies ? (
            <PixelPet
              species={petSpecies}
              stage={petStage ?? "BABY"}
              className={`${RAIL_PET_SIZE[petStage ?? "BABY"]} drop-shadow-[0_2px_3px_rgba(0,0,0,0.28)]`}
            />
          ) : (
            <Icon className="size-4" />
          )}
        </span>
        <span className="truncate">{link.label}</span>
        {active ? (
          <span
            aria-hidden="true"
            className="absolute -end-3 top-1/2 h-7 w-1 -translate-y-1/2 rounded-s-full bg-gradient-to-b from-brand to-accent"
          />
        ) : null}
      </Link>
    </li>
  );
}

function NavItems({
  groups,
  pathname,
  petSpecies,
  petStage,
  onNavigate,
}: {
  groups: NavGroup[];
  pathname: string;
  petSpecies: PetSpecies | null;
  petStage: PetStage | null;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-5 [@media(max-height:820px)]:space-y-2.5">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-2 flex items-center gap-2 px-3 text-[11px] font-bold text-muted [@media(max-height:820px)]:mb-1">
            <span aria-hidden="true" className="h-px w-3 bg-line-strong" />
            {group.label}
          </p>
          <ul className="space-y-1 [@media(max-height:820px)]:space-y-0.5">
            {group.links.map((link) => (
              <NavLinkItem
                key={link.href}
                link={link}
                active={link.match(pathname)}
                petSpecies={petSpecies}
                petStage={petStage}
                onNavigate={onNavigate}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function AppShell({
  user,
  children,
  caseFilesEnabled = true,
  arenaEnabled = true,
  petSpecies = null,
  petStage = null,
}: {
  user: CurrentUser;
  children: ReactNode;
  caseFilesEnabled?: boolean;
  arenaEnabled?: boolean;
  petSpecies?: PetSpecies | null;
  petStage?: PetStage | null;
}) {
  const pathname = usePathname() ?? "";
  const groups = navGroupsForRole(user.role, { caseFilesEnabled, arenaEnabled });
  const isLearner = user.role === "LEARNER";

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
        <div className="console-topline pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-70" />
        <div className="relative flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-5">
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setDrawerPath(pathname)}
            aria-label="باز کردن منو"
            aria-expanded={drawerOpen}
            aria-controls="app-mobile-nav"
            data-testid="app-menu-button"
            className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-soft shadow-soft transition hover:border-line-strong hover:text-ink lg:hidden"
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
            {isLearner && user.streak > 0 ? (
              <span
                title={`${formatFaNumber(user.streak)} روز پیاپی`}
                className="hidden h-9 items-center gap-1.5 rounded-full border border-warn/30 bg-warn-soft px-3 text-xs font-bold text-warn-ink sm:inline-flex"
              >
                <FlameIcon className="size-4 text-warn-ink" />
                <span className="tabular-nums">{formatFaNumber(user.streak)}</span>
              </span>
            ) : null}
            {isLearner ? (
              <div
                data-testid="header-xp"
                className="hidden rounded-2xl border border-line bg-surface/85 px-3 py-1.5 shadow-soft lg:block"
              >
                <XpBar xp={user.xp} level={user.level} />
              </div>
            ) : null}
            <ThemeSwitcher />
            <AccountMenu user={user} />
          </div>
        </div>
        {isLearner ? (
          <div
            data-testid="header-xp-mobile"
            className="relative border-t border-line/70 px-3 py-1.5 lg:hidden"
          >
            <XpStrip xp={user.xp} level={user.level} />
          </div>
        ) : null}
      </header>

      {showRail ? (
        <aside
          id="app-sidebar"
          data-testid="app-sidebar"
          className="fixed bottom-0 start-0 top-16 z-30 hidden w-64 flex-col border-e border-line bg-surface/90 backdrop-blur-xl lg:flex"
        >
          <div
            aria-hidden="true"
            className="dot-grid pointer-events-none absolute inset-0 opacity-20 [mask-image:linear-gradient(to_bottom,black,transparent_60%)]"
          />
          <nav
            aria-label="ناوبری اصلی"
            className="relative min-h-0 flex-1 overflow-y-auto p-3 [@media(max-height:820px)]:p-2"
          >
            <NavItems
              groups={groups}
              pathname={pathname}
              petSpecies={petSpecies}
              petStage={petStage}
            />
          </nav>
          <div className="relative m-3 mt-0 hidden shrink-0 overflow-hidden rounded-2xl border border-dashed border-line-strong bg-surface-2/60 p-3.5 [@media(min-height:820px)]:block">
            <ArchitectureMotif
              variant="stack"
              className="pointer-events-none absolute -bottom-6 -end-5 h-24 w-auto text-brand/15"
            />
            <div className="relative flex items-center gap-2 text-xs font-bold text-ink">
              <span className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-brand-soft to-surface text-brand-ink ring-1 ring-inset ring-brand/25">
                <BoltIcon className="size-3.5" />
              </span>
              هر روز یک قدم
            </div>
            <p className="relative mt-2 text-xs leading-5 text-muted">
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
            <nav aria-label="ناوبری موبایل" className="min-h-0 flex-1 overflow-y-auto p-3">
              <NavItems
                groups={groups}
                pathname={pathname}
                petSpecies={petSpecies}
                petStage={petStage}
                onNavigate={() => setDrawerPath(null)}
              />
            </nav>
          </div>
        </div>
      ) : null}
    </>
  );
}
