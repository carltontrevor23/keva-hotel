"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import LogoutButton from "@/components/auth/LogoutButton";

type DashboardRole = "ADMIN" | "STAFF";

type DashboardShellProps = {
  role: DashboardRole;
  user: { name: string; email: string };
  title: string;
  description?: string;
  children: ReactNode;
};

type NavigationItem = {
  label: string;
  href?: string;
};

const navigationByRole: Record<DashboardRole, NavigationItem[]> = {
  ADMIN: [
    { label: "Overview", href: "/admin" },
    { label: "Bookings", href: "/admin/bookings" },
    { label: "Rooms" },
    { label: "Room Categories" },
    { label: "Guests" },
    { label: "Conference Facilities" },
    { label: "Offers" },
    { label: "Staff & Users" },
    { label: "Payments" },
    { label: "Settings" },
  ],
  STAFF: [
    { label: "Overview", href: "/staff" },
    { label: "Bookings", href: "/staff/bookings" },
    { label: "Check-ins", href: "/staff/check-ins" },
    { label: "Check-outs", href: "/staff/check-outs" },
    { label: "Guest Information", href: "/staff/guest-information" },
    { label: "Operational Notes", href: "/staff/operational-notes" },
  ],
};

const roleLabels: Record<DashboardRole, string> = {
  ADMIN: "Administrator",
  STAFF: "Staff",
};

function NavigationItems({
  role,
  pathname,
  onNavigate,
}: {
  role: DashboardRole;
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label={`${roleLabels[role]} navigation`}>
      <p className="mb-3 px-3 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[#6E572E]">
        Workspace
      </p>
      <ul className="space-y-1">
        {navigationByRole[role].map((item) => {
          const isActive =
            item.href !== undefined &&
            (pathname === item.href ||
              ((item.href !== "/admin" && item.href !== "/staff") &&
                pathname.startsWith(`${item.href}/`)));

          return (
            <li key={item.label}>
              {item.href ? (
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={onNavigate}
                  className={`flex min-h-11 items-center gap-3 rounded-sm px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E] ${
                    isActive
                      ? "bg-[#1A1A1A] font-medium text-[#FBF9F4]"
                      : "text-[#1A1A1A] hover:bg-[#E7E1D6]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isActive ? "bg-[#D8C49A]" : "bg-[#8B7752]"
                    }`}
                  />
                  {item.label}
                </Link>
              ) : (
                <div
                  title={`${item.label} is coming in a future phase`}
                  className="flex min-h-11 items-center justify-between gap-3 rounded-sm px-3 text-sm text-[#4E4A43]"
                >
                  <span className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-[#C8BDA8]"
                    />
                    {item.label}
                    <span className="sr-only">, coming soon</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="rounded-full border border-[#D6CDBD] px-2 py-0.5 text-[0.6rem] font-medium uppercase tracking-[0.1em] text-[#5C554A]"
                  >
                    Soon
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function DashboardBrand({ role }: { role: DashboardRole }) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 items-center justify-center border border-[#A8884F] text-lg text-[#6E572E]"
        style={{ fontFamily: "var(--font-aurelia-serif)" }}
      >
        K
      </span>
      <span className="min-w-0">
        <span
          className="block text-lg leading-tight tracking-[0.12em] text-[#1A1A1A]"
          style={{ fontFamily: "var(--font-aurelia-serif)" }}
        >
          KEVA HOTEL
        </span>
        <span className="mt-1 block text-[0.62rem] font-medium uppercase tracking-[0.16em] text-[#5B554B]">
          {roleLabels[role]} workspace
        </span>
      </span>
    </div>
  );
}

function UserProfile({
  role,
  user,
}: {
  role: DashboardRole;
  user: DashboardShellProps["user"];
}) {
  const initials =
    user.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "KH";

  return (
    <details className="relative">
      <summary
        aria-label={`${user.name}, ${roleLabels[role]} account options`}
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-sm p-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E] [&::-webkit-details-marker]:hidden"
      >
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1A1A1A] text-xs font-semibold tracking-wide text-[#FBF9F4]"
        >
          {initials}
        </span>
        <span className="hidden min-w-0 text-left sm:block">
          <span className="block max-w-40 truncate text-sm font-medium text-[#1A1A1A]">
            {user.name}
          </span>
          <span className="block text-xs text-[#4E4A43]">
            {roleLabels[role]}
          </span>
        </span>
        <svg
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-[#4E4A43]"
          viewBox="0 0 20 20"
          fill="none"
        >
          <path
            d="m5 7.5 5 5 5-5"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
          />
        </svg>
      </summary>
      <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-sm border border-[#E7E1D6] bg-[#FBF9F4] p-4 shadow-lg">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#6E572E]">
          Signed in
        </p>
        <p className="mt-2 break-words text-sm font-medium text-[#1A1A1A]">
          {user.name}
        </p>
        <p className="mt-1 break-words text-xs text-[#4E4A43]">{user.email}</p>
        <div className="mt-4 border-t border-[#E7E1D6] pt-4">
          <LogoutButton />
        </div>
      </div>
    </details>
  );
}

export default function DashboardShell({
  role,
  user,
  title,
  description,
  children,
}: DashboardShellProps) {
  const pathname = usePathname() ?? "";
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const mobileNavigationRef = useRef<HTMLElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileNavigationOpen) {
      return;
    }

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const trigger = mobileTriggerRef.current;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    mobileNavigationRef.current
      ?.querySelector<HTMLButtonElement>("[data-close-navigation]")
      ?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileNavigationOpen(false);
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusableItems =
        mobileNavigationRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]):not([tabindex="-1"])'
        );
      if (!focusableItems?.length) {
        return;
      }

      const first = focusableItems[0];
      const last = focusableItems[focusableItems.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocus?.isConnected) {
        previousFocus.focus();
      } else {
        trigger?.focus();
      }
    };
  }, [mobileNavigationOpen]);

  return (
    <div className="min-h-screen bg-[#FBF9F4] text-[#1A1A1A]">
      <a
        href="#dashboard-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:bg-[#1A1A1A] focus:px-4 focus:py-3 focus:text-sm focus:text-[#FBF9F4]"
      >
        Skip to dashboard content
      </a>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-[#E7E1D6] bg-[#F2ECE1] lg:flex">
          <div className="px-6 py-7">
            <DashboardBrand role={role} />
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-5">
            <NavigationItems role={role} pathname={pathname} />
          </div>
          <div className="border-t border-[#E7E1D6] px-6 py-5">
            <p className="text-xs font-medium text-[#1A1A1A]">
              Internal workspace
            </p>
            <p className="mt-1 text-xs leading-5 text-[#4E4A43]">
              Access is limited to authorized hotel accounts.
            </p>
          </div>
        </aside>

        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-[4.5rem] items-center justify-between gap-3 border-b border-[#E7E1D6] bg-[#FBF9F4]/95 px-4 backdrop-blur sm:px-6 lg:px-10">
            <div className="flex min-w-0 items-center gap-3">
              <button
                ref={mobileTriggerRef}
                type="button"
                aria-label="Open dashboard navigation"
                aria-controls="dashboard-mobile-navigation"
                aria-expanded={mobileNavigationOpen}
                onClick={() => setMobileNavigationOpen(true)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#E7E1D6] text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E] lg:hidden"
              >
                <svg
                  aria-hidden="true"
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M4 7h16M4 12h16M4 17h16"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="1.6"
                  />
                </svg>
              </button>
              <div className="min-w-0 lg:hidden">
                <DashboardBrand role={role} />
              </div>
              <p className="hidden text-sm text-[#4E4A43] lg:block">
                {roleLabels[role]} workspace
              </p>
            </div>
            <UserProfile role={role} user={user} />
          </header>

          <main
            id="dashboard-main"
            tabIndex={-1}
            className="flex-1 px-4 py-8 outline-none sm:px-6 sm:py-10 lg:px-10"
          >
            <div className="mx-auto max-w-7xl">
              <div className="mb-8 border-b border-[#E7E1D6] pb-6 sm:mb-10">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6E572E]">
                  {roleLabels[role]}
                </p>
                <h1
                  className="mt-2 text-3xl leading-tight text-[#1A1A1A] sm:text-4xl"
                  style={{ fontFamily: "var(--font-aurelia-serif)" }}
                >
                  {title}
                </h1>
                {description && (
                  <p className="mt-3 max-w-2xl text-sm leading-6 text-[#4E4A43] sm:text-base">
                    {description}
                  </p>
                )}
              </div>
              {children}
            </div>
          </main>

          <footer className="border-t border-[#E7E1D6] px-4 py-4 text-xs text-[#4E4A43] sm:px-6 lg:px-10">
            Keva Hotel <span aria-hidden="true">·</span> Internal workspace
          </footer>
        </div>
      </div>

      <div
        className={`fixed inset-0 z-50 lg:hidden ${
          mobileNavigationOpen ? "block" : "hidden"
        }`}
        aria-hidden={!mobileNavigationOpen}
      >
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setMobileNavigationOpen(false)}
          className="absolute inset-0 h-full w-full bg-[#1A1A1A]/45"
          aria-label="Close dashboard navigation"
        />
        <aside
          id="dashboard-mobile-navigation"
          ref={mobileNavigationRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="dashboard-mobile-title"
          className="relative flex h-full w-80 max-w-[88vw] flex-col overflow-y-auto border-r border-[#E7E1D6] bg-[#F2ECE1] shadow-xl"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#E7E1D6] px-5 py-5">
            <div id="dashboard-mobile-title">
              <DashboardBrand role={role} />
            </div>
            <button
              type="button"
              data-close-navigation=""
              onClick={() => setMobileNavigationOpen(false)}
              aria-label="Close dashboard navigation"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#D6CDBD] text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E]"
            >
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
              >
                <path
                  d="m6 6 12 12M18 6 6 18"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="1.6"
                />
              </svg>
            </button>
          </div>
          <div className="flex-1 px-4 py-6">
            <NavigationItems
              role={role}
              pathname={pathname}
              onNavigate={() => setMobileNavigationOpen(false)}
            />
          </div>
          <div className="border-t border-[#E7E1D6] px-5 py-5 text-xs leading-5 text-[#4E4A43]">
            Access is limited to authorized hotel accounts.
          </div>
        </aside>
      </div>
    </div>
  );
}
