"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  SlidersHorizontal,
  Users,
  BookOpenCheck,
  FilePlus2,
  CalendarClock,
  Activity,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/ui/brand-logo";

const ORG_NAV = [
  { label: "Dashboard", href: "/org", icon: LayoutDashboard },
  { label: "Subjects, Classes & Batches", href: "/org/structure", icon: SlidersHorizontal },
  { label: "Students & Capacity", href: "/org/students", icon: Users },
  { label: "Question Bank & OCR", href: "/org/question-bank", icon: BookOpenCheck },
  { label: "Create Examination", href: "/org/examinations/create", icon: FilePlus2 },
  { label: "Examination Schedule", href: "/org/examinations", icon: CalendarClock },
  { label: "Live Monitoring", href: "/org/monitoring", icon: Activity },
  { label: "Results & Reports", href: "/org/results", icon: BarChart3 },
  { label: "Settings", href: "/org/settings", icon: Settings },
];

export function OrgShell({
  orgName,
  orgCode,
  orgType,
  orgLogoUrl,
  adminName,
  adminUsername,
  children,
}: {
  orgName: string;
  orgCode?: string;
  orgType: "COACHING_CENTRE" | "PRIVATE_TUTOR";
  orgLogoUrl?: string;
  adminName: string;
  adminUsername: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);

  const isActive = (href: string) => {
    if (href === "/org") return pathname === "/org";
    if (href === "/org/examinations") {
      return (
        pathname === "/org/examinations" ||
        (pathname.startsWith("/org/examinations/") &&
          !pathname.startsWith("/org/examinations/create"))
      );
    }
    return pathname.startsWith(href);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const sidebar = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between border-b border-graphite-800 px-5 py-4">
          <BrandLogo
            name={orgName}
            subtitle={orgType === "COACHING_CENTRE" ? "Coaching Centre" : "Private Tutor"}
            logoUrl={orgLogoUrl}
            dark
          />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-bone-300 hover:bg-graphite-800 lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Organization Admin navigation" className="mt-4 space-y-1 px-3">
          {ORG_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#FF8882] text-graphite-900 font-semibold shadow-sm"
                    : "text-bone-200 hover:bg-graphite-800 hover:text-bone-50"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-graphite-800 p-3">
        <div className="mb-2 rounded-lg bg-graphite-800/80 border border-graphite-700 px-3 py-2.5">
          <p className="text-xs font-semibold text-bone-200 truncate">{adminName}</p>
          <p className="text-[11px] text-bone-300 truncate">
            @{adminUsername} &bull; Org Admin
          </p>
          {orgCode ? (
            <p className="mt-0.5 font-mono text-[10px] text-[#FF8882] truncate">
              ID: {orgCode}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-bone-200 hover:bg-graphite-800 hover:text-bone-50"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{loggingOut ? "Logging out..." : "Logout"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-bone-200 lg:flex">
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 bg-graphite-900 text-bone-200 border-r border-graphite-800">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebar}</div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-graphite-950/75"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-graphite-900 text-bone-200 shadow-2xl overflow-y-auto">
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-bone-400 bg-bone-50/95 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-bone-400 text-graphite-900 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <span className="hidden sm:inline text-xs font-semibold text-graphite-900">
                {orgName} — Organization Workspace
              </span>
            </div>

            <Link
              href="/org/examinations/create"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#FF8882] px-3.5 py-1.5 text-xs font-semibold text-graphite-900 hover:bg-[#E86F69] shadow-sm"
            >
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
              Create Examination
            </Link>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
