"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpenCheck,
  Building2,
  Crown,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";

type PortalTab = "ALL" | "COACHING_CENTRE" | "PRIVATE_TUTOR" | "STUDENT";

function portalFromParam(param: string | null): PortalTab {
  if (param === "coaching" || param === "COACHING_CENTRE") return "COACHING_CENTRE";
  if (param === "tutor" || param === "PRIVATE_TUTOR") return "PRIVATE_TUTOR";
  if (param === "student" || param === "STUDENT") return "STUDENT";
  return "ALL";
}

export function LoginPortalGateway({
  platformName,
  platformLogoUrl,
  isDev,
}: {
  platformName: string;
  platformTagline: string;
  platformLogoUrl?: string;
  isDev: boolean;
}) {
  const searchParams = useSearchParams();
  const [portalTab, setPortalTab] = React.useState<PortalTab>(() =>
    portalFromParam(searchParams.get("portal"))
  );

  React.useEffect(() => {
    setPortalTab(portalFromParam(searchParams.get("portal")));
  }, [searchParams]);

  const isStudentMode = portalTab === "STUDENT";
  const [lastAdminTab, setLastAdminTab] = React.useState<
    "ALL" | "COACHING_CENTRE" | "PRIVATE_TUTOR"
  >(() =>
    portalTab === "COACHING_CENTRE" || portalTab === "PRIVATE_TUTOR" ? portalTab : "ALL"
  );

  const selectAdminTab = (tab: "ALL" | "COACHING_CENTRE" | "PRIVATE_TUTOR") => {
    setLastAdminTab(tab);
    setPortalTab(tab);
  };

  const headingMeta = {
    STUDENT: {
      title: "Student Portal Login",
      sub: "Sign in using your student email or the Unique Student ID provided by your institute.",
    },
    COACHING_CENTRE: {
      title: "Coaching Center Log In",
      sub: "Sign in using your registered email or permanent Coaching Center Admin ID.",
    },
    PRIVATE_TUTOR: {
      title: "Private Tuition Teacher Log In",
      sub: "Sign in using your registered email or permanent Private Teacher Admin ID.",
    },
    ALL: {
      title: "Sign in to Your Account",
      sub: "Platform Owner, Coaching Center Admins, Private Tuition Teachers, and Students.",
    },
  }[portalTab];

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#F4F8F7] text-[#194350]">
      {/* Clean Top Light Header matching Registration Page */}
      <header className="sticky top-0 z-30 border-b border-[#9DBEB8]/45 bg-white/95 backdrop-blur px-4 sm:px-8 lg:px-12 py-3">
        <div className="mx-auto w-full max-w-6xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={platformLogoUrl || "/media/logo.png"}
                alt={`${platformName} logo`}
                className="h-9 sm:h-10 w-auto object-contain shrink-0"
              />
              <div className="leading-tight">
                <span className="block text-base font-bold tracking-tight text-[#194350]">
                  {platformName}
                </span>
                <span className="block text-[11px] font-medium text-[#306270]">
                  Educator &amp; Institute CBT Portal
                </span>
              </div>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC2B4]/80 px-3.5 py-1.5 text-xs font-semibold text-[#194350]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#194350]" aria-hidden="true" />
              Anti-Cheating Examination Access
            </span>
            <Link
              href="/tutor"
              className="text-xs font-semibold text-[#194350] hover:underline"
            >
              Register / Tutor Portal
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#306270] hover:text-[#194350]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Home
            </Link>
          </div>
        </div>
      </header>

      {/* Main Fluid Content Container */}
      <div className="flex-1 w-full mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Top Two Horizontal Portal Selector Cards */}
        <div
          role="tablist"
          aria-label="Choose Student or Admin Login"
          className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isStudentMode}
            onClick={() => setPortalTab("STUDENT")}
            className={`flex items-center gap-4 rounded-2xl p-4 sm:p-5 text-left transition-all bg-white ${
              isStudentMode
                ? "border-2 border-[#194350] shadow-sm"
                : "border border-[#9DBEB8]/70 hover:border-[#194350]/50"
            }`}
          >
            <div
              className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                isStudentMode
                  ? "bg-[#194350] text-white"
                  : "bg-[#FFC2B4] text-[#194350]"
              }`}
            >
              <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display text-base font-bold text-[#194350]">
                Student Login
              </div>
              <p className="mt-0.5 text-xs text-[#306270]">
                Take assigned JEE &amp; NEET tests and view instant scorecards.
              </p>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={!isStudentMode}
            onClick={() => setPortalTab(lastAdminTab)}
            className={`flex items-center gap-4 rounded-2xl p-4 sm:p-5 text-left transition-all bg-white ${
              !isStudentMode
                ? "border-2 border-[#194350] shadow-sm"
                : "border border-[#9DBEB8]/70 hover:border-[#194350]/50"
            }`}
          >
            <div
              className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                !isStudentMode
                  ? "bg-[#194350] text-white"
                  : "bg-[#FFC2B4] text-[#194350]"
              }`}
            >
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display text-base font-bold text-[#194350]">
                Coaching Center / Tutor / Owner
              </div>
              <p className="mt-0.5 text-xs text-[#306270]">
                Manage question banks, schedule exams, and monitor live rooms.
              </p>
            </div>
          </button>
        </div>

        {/* Main White Rounded Container */}
        <div className="w-full rounded-2xl border border-[#9DBEB8]/60 bg-white p-6 sm:p-8 lg:p-10 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#9DBEB8]/40 pb-5 mb-6">
            <div>
              <h1 className="text-2xl sm:text-[28px] font-display font-bold tracking-tight text-[#194350]">
                {headingMeta.title}
              </h1>
              <p className="mt-1 text-sm text-[#245361]">{headingMeta.sub}</p>
            </div>

            {!isStudentMode ? (
              <div
                role="group"
                aria-label="Admin Portal Type"
                className="inline-flex flex-wrap rounded-xl bg-[#9DBEB8]/25 p-1 border border-[#9DBEB8]/50 shrink-0 self-start"
              >
                <button
                  type="button"
                  onClick={() => selectAdminTab("ALL")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    portalTab === "ALL"
                      ? "bg-[#194350] text-white shadow-sm"
                      : "text-[#194350] hover:bg-white/60"
                  }`}
                >
                  <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                  Owner / All
                </button>
                <button
                  type="button"
                  onClick={() => selectAdminTab("COACHING_CENTRE")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    portalTab === "COACHING_CENTRE"
                      ? "bg-[#194350] text-white shadow-sm"
                      : "text-[#194350] hover:bg-white/60"
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Coaching Center
                </button>
                <button
                  type="button"
                  onClick={() => selectAdminTab("PRIVATE_TUTOR")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    portalTab === "PRIVATE_TUTOR"
                      ? "bg-[#194350] text-white shadow-sm"
                      : "text-[#194350] hover:bg-white/60"
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Private Teacher
                </button>
              </div>
            ) : null}
          </div>

          <LoginForm
            key={`gateway-login-${portalTab}`}
            platformName={platformName}
            platformTagline=""
            platformLogoUrl={platformLogoUrl}
            isDev={isDev}
            initialPortal={portalTab}
            embedded
          />

          <div className="mt-6 border-t border-[#9DBEB8]/35 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#306270]">
            {isStudentMode ? (
              <span>
                Student accounts are issued by your Coaching Center or Private Tuition Teacher.
              </span>
            ) : (
              <span>New Coaching Center or Private Tuition Teacher?</span>
            )}
            <Link href="/tutor" className="font-semibold text-[#194350] hover:underline">
              Register New Center / Tutor (₹1,000/month) &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
