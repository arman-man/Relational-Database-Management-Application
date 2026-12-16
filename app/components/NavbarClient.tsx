"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SessionUser } from "@/lib/session";

type Props = {
  user: SessionUser;
};

const REPORT_LINKS = [
  {
    label: "Dog Rescue Report",
    description: "7-month surrenders, 60+ day adoptions & expenses",
    href: "/reports/dog-rescue",
  },
  {
    label: "Monthly Adoptions",
    description: "12-month breed surrenders, fees & net profit",
    href: "/reports/monthly-adoptions",
  },
  {
    label: "Expense Analysis",
    description: "Total spending grouped by vendor",
    href: "/reports/expenses",
  },
  {
    label: "Volunteer Anniversaries",
    description: "Monthly volunteer service milestones",
    href: "/reports/volunteer-anniversaries",
  },
  {
    label: "Volunteer Lookup",
    description: "Search volunteer directory by name",
    href: "/volunteers/lookup",
  },
];

function getInitials(username: string): string {
  const parts = username.split(/[._\-\s]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return username.slice(0, 2).toUpperCase();
}

export default function NavbarClient({ user }: Props) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isReportsActive =
    pathname.startsWith("/reports") || pathname.startsWith("/volunteers");

  const isDogsActive = pathname === "/dogs" || pathname.startsWith("/dogs/");
  const isNewAppActive = pathname === "/adoption-applications/new";
  const isReviewActive = pathname === "/adoption-applications";

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  if (pathname === "/login") {
    return null;
  }

  const navLinkClass = (active: boolean) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      active
        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
        : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-neutral-800 dark:hover:text-white"
    }`;

  const roleBadge = user.is_executive_director
    ? {
        label: "Executive Director",
        cls: "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-400/30",
      }
    : user.has_two_years
      ? {
          label: "Volunteer · 2+ yrs",
          cls: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-400/30",
        }
      : {
          label: "Volunteer",
          cls: "bg-gray-100 text-gray-700 ring-1 ring-inset ring-gray-500/20 dark:bg-neutral-800 dark:text-gray-300 dark:ring-neutral-600/40",
        };

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200/80 bg-white/90 backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-950/90">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
        <div className="flex flex-wrap items-center gap-6">
          <Link
            href="/dogs"
            className="flex items-center gap-2.5 text-gray-900 transition-opacity hover:opacity-90 dark:text-white"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <circle cx="7" cy="9" r="2" />
                <circle cx="12" cy="6.5" r="2" />
                <circle cx="17" cy="9" r="2" />
                <path d="M12 11c-3.2 0-5.8 2.3-5.8 5.2 0 1.6 1.2 2.8 2.8 2.8 1.2 0 2-.5 3-.5s1.8.5 3 .5c1.6 0 2.8-1.2 2.8-2.8 0-2.9-2.6-5.2-5.8-5.2z" />
              </svg>
            </span>
            <span className="text-base font-bold tracking-tight">
              Their New Leash
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex flex-wrap items-center gap-1"
          >
            <Link href="/dogs" className={navLinkClass(isDogsActive)}>
              Dashboard
            </Link>

            <Link
              href="/adoption-applications/new"
              className={navLinkClass(isNewAppActive)}
            >
              New Application
            </Link>

            {user.is_executive_director && (
              <>
                <Link
                  href="/adoption-applications"
                  className={navLinkClass(isReviewActive)}
                >
                  Review Apps
                </Link>

                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    onClick={() => setMenuOpen((open) => !open)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 ${navLinkClass(
                      isReportsActive || menuOpen
                    )}`}
                  >
                    <span>Reports &amp; Staff</span>
                    <svg
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className={`h-4 w-4 transition-transform ${
                        menuOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>

                  {menuOpen && (
                    <div
                      role="menu"
                      className="absolute left-0 mt-2 w-72 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg dark:border-neutral-800 dark:bg-neutral-900"
                    >
                      {REPORT_LINKS.map((item) => {
                        const active =
                          pathname === item.href ||
                          pathname.startsWith(`${item.href}/`);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            role="menuitem"
                            onClick={() => setMenuOpen(false)}
                            className={`block rounded-lg px-3 py-2 transition-colors ${
                              active
                                ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                                : "text-gray-800 hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-neutral-800"
                            }`}
                          >
                            <div className="text-sm font-medium">
                              {item.label}
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">
                              {item.description}
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-700 ring-1 ring-gray-200 dark:bg-neutral-800 dark:text-gray-200 dark:ring-neutral-700"
            >
              {getInitials(user.username)}
            </span>
            <div className="hidden leading-tight sm:block">
              <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {user.username}
              </div>
              <span
                className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${roleBadge.cls}`}
              >
                {roleBadge.label}
              </span>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="hidden h-6 w-px bg-gray-200 sm:block dark:bg-neutral-800"
          />

          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 shadow-xs transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-200 dark:hover:border-red-900/70 dark:hover:bg-red-950/50 dark:hover:text-red-300"
            >
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M3 4.25A2.25 2.25 0 015.25 2h5.5A2.25 2.25 0 0113 4.25v2a.75.75 0 01-1.5 0v-2a.75.75 0 00-.75-.75h-5.5a.75.75 0 00-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 00.75-.75v-2a.75.75 0 011.5 0v2A2.25 2.25 0 0110.75 18h-5.5A2.25 2.25 0 013 15.75V4.25z"
                  clipRule="evenodd"
                />
                <path
                  fillRule="evenodd"
                  d="M6 10a.75.75 0 01.75-.75h9.546l-1.048-.943a.75.75 0 111.004-1.114l2.5 2.25a.75.75 0 010 1.114l-2.5 2.25a.75.75 0 11-1.004-1.114l1.048-.943H6.75A.75.75 0 016 10z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Logout</span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
