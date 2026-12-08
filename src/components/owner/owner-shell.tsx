"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  UserCheck,
  Layers,
  Inbox,
  Users,
  ClipboardList,
  CreditCard,
  PackageCheck,
  Settings,
  FileText,
  LogOut,
  Menu,
  X,
  Crown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/ui/brand-logo";

export function OwnerShell({
  ownerName,
  ownerUsername,
  platformName,
  platformLogoUrl,
  children,
}: {
  ownerName: string;
  ownerUsername: string;
  platformName: string;
  platformLogoUrl?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);

  const typeParam = searchParams.get("type");

  const navItems = [
    { label: "Overview", href: "/owner", icon: LayoutDashboard, active: pathname === "/owner" },
    {
      label: "Coaching Centres",
      href: "/owner/organizations?type=COACHING_CENTRE",
      icon: Building2,
      active: pathname === "/owner/organizations" && typeParam === "COACHING_CENTRE",
    },
    {
      label: "Private Tutors",
      href: "/owner/organizations?type=PRIVATE_TUTOR",
      icon: UserCheck,
      active: pathname === "/owner/organizations" && typeParam === "PRIVATE_TUTOR",
    },
    {
      label: "All Organizations",
      href: "/owner/organizations",
      icon: Layers,
      active: pathname === "/owner/organizations" && !typeParam,
    },
    {
      label: "Organization Requests",
      href: "/owner/requests",
      icon: Inbox,
      active: pathname === "/owner/requests",
    },
    {
      label: "Student Overview",
      href: "/owner/students",
      icon: Users,
      active: pathname === "/owner/students",
    },
    {
      label: "Examination Overview",
      href: "/owner/examinations",
      icon: ClipboardList,
      active: pathname === "/owner/examinations",
    },
    {
      label: "Payments (Future)",
      href: "/owner/payments",
      icon: CreditCard,
      active: pathname === "/owner/payments",
    },
    {
      label: "Subscription Plans (Future)",
      href: "/owner/plans",
      icon: PackageCheck,
      active: pathname === "/owner/plans",
    },
    {
      label: "Platform Settings",
      href: "/owner/settings",
      icon: Settings,
      active: pathname === "/owner/settings",
    },
    {
      label: "Audit Logs",
      href: "/owner/audit-logs",
      icon: FileText,
      active: pathname === "/owner/audit-logs",
    },
  ];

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
            name={platformName}
            subtitle="Platform Owner"
            logoUrl={platformLogoUrl}
            dark
          />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="rounded-lg p-1.5 text-bone-300 hover:bg-graphite-800 lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Platform Owner navigation" className="mt-4 space-y-1 px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={item.active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  item.active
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
          <p className="text-xs font-semibold text-bone-200 truncate">{ownerName}</p>
          <p className="text-[11px] text-[#FFC2B4] truncate">
            @{ownerUsername} &bull; Master Authority
          </p>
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
              <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-graphite-900">
                <Crown className="h-4 w-4 text-[#FF8882]" aria-hidden="true" />
                <span>Platform Owner Control Center</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/owner/organizations?create=COACHING_CENTRE"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-graphite-900 px-3 py-1.5 text-xs font-semibold text-bone-200 hover:bg-graphite-800"
              >
                <Building2 className="h-3.5 w-3.5 text-[#FFC2B4]" aria-hidden="true" />
                Assign Coaching Centre
              </Link>
              <Link
                href="/owner/organizations?create=PRIVATE_TUTOR"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#FF8882] px-3 py-1.5 text-xs font-semibold text-graphite-900 hover:bg-[#E86F69]"
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Assign Private Tutor
              </Link>
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
