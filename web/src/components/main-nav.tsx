"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/courses", label: "دوره‌ها", match: (path: string) => path.startsWith("/courses") },
  { href: "/dashboard", label: "پیشرفت من", match: (path: string) => path === "/dashboard" },
  { href: "/review", label: "مرور", match: (path: string) => path === "/review" },
  { href: "/friends", label: "دوستان", match: (path: string) => path === "/friends" || path === "/leaderboard" },
];

export function MainNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="ناوبری اصلی"
      className="order-3 w-full rounded-full border border-line bg-surface-2 p-1 text-sm sm:order-none sm:w-auto"
    >
      <ul className="flex items-center gap-1">
        {links.map((link) => {
          const active = link.match(pathname ?? "");
          return (
            <li key={link.href} className="flex-1 sm:flex-none">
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
