"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Role = "LEARNER" | "TEACHER" | "ADMIN";

type NavLink = {
  href: string;
  label: string;
  match: (path: string) => boolean;
  /** Role links stay in the account menu on very small screens. */
  desktopOnly?: boolean;
};

function linksForRole(role: Role): NavLink[] {
  const courses: NavLink = {
    href: "/courses",
    label: "دوره‌ها",
    match: (path) => path.startsWith("/courses"),
  };

  if (role === "ADMIN") {
    return [
      courses,
      {
        href: "/teacher/courses",
        label: "پنل معلم",
        match: (path) => path.startsWith("/teacher"),
        desktopOnly: true,
      },
      {
        href: "/admin/moderation",
        label: "بازبینی",
        match: (path) => path.startsWith("/admin/moderation"),
        desktopOnly: true,
      },
      {
        href: "/admin/ai-usage",
        label: "مصرف AI",
        match: (path) => path.startsWith("/admin/ai-usage"),
        desktopOnly: true,
      },
      {
        href: "/admin/analytics",
        label: "تحلیل",
        match: (path) => path.startsWith("/admin/analytics"),
        desktopOnly: true,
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
            desktopOnly: true,
          },
        ]
      : []),
    {
      href: "/dashboard",
      label: "پیشرفت من",
      match: (path) => path === "/dashboard",
    },
    {
      href: "/review",
      label: "مرور",
      match: (path) => path === "/review",
    },
    {
      href: "/friends",
      label: "دوستان",
      match: (path) => path === "/friends" || path === "/leaderboard",
    },
    {
      href: "/pet",
      label: "پت من",
      match: (path) => path === "/pet",
      desktopOnly: true,
    },
  ];
}

export function MainNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const links = linksForRole(role);

  return (
    <nav
      aria-label="ناوبری اصلی"
      className="order-3 w-full rounded-full border border-line bg-surface-2 p-1 text-sm sm:order-none sm:w-auto"
    >
      <ul className="flex items-center gap-1">
        {links.map((link) => {
          const active = link.match(pathname ?? "");
          return (
            <li
              key={link.href}
              className={
                link.desktopOnly
                  ? "hidden sm:flex sm:flex-none"
                  : "flex-1 sm:flex-none"
              }
            >
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`block rounded-full px-3.5 py-1.5 text-center font-medium transition ${
                  active
                    ? "bg-surface text-ink shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
