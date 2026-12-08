"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Building2, LogIn, UserCheck, ArrowLeft } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { RegisterForm } from "@/components/auth/register-form";

type TutorCategory = "COACHING_CENTRE" | "PRIVATE_TUTOR";
type GatewayAction = "LOGIN" | "REGISTER";

export function TutorPortalGateway({
  platformName,
  platformTagline,
  platformLogoUrl,
  isDev,
  defaultAction = "REGISTER",
}: {
  platformName: string;
  platformTagline: string;
  platformLogoUrl?: string;
  isDev: boolean;
  defaultAction?: GatewayAction;
}) {
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");
  const modeParam = searchParams.get("mode");

  const [category, setCategory] = React.useState<TutorCategory>(() =>
    typeParam === "PRIVATE_TUTOR" ? "PRIVATE_TUTOR" : "COACHING_CENTRE"
  );
  const [action, setAction] = React.useState<GatewayAction>(() =>
    modeParam === "login"
      ? "LOGIN"
      : modeParam === "register"
      ? "REGISTER"
      : defaultAction
  );

  React.useEffect(() => {
    if (typeParam === "PRIVATE_TUTOR" || typeParam === "COACHING_CENTRE") {
      setCategory(typeParam);
    }
    if (modeParam === "register") {
      setAction("REGISTER");
    } else if (modeParam === "login") {
      setAction("LOGIN");
    }
  }, [typeParam, modeParam]);

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#F4F8F7] text-[#194350]">
      {/* Clean Top Light Header matching Stitch Layout */}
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
              <Building2 className="h-3.5 w-3.5 text-[#194350]" aria-hidden="true" />
              For Coaching Centers &amp; Tutors
            </span>
            <Link
              href="/login?portal=student"
              className="text-xs font-semibold text-[#194350] hover:underline"
            >
              Student Login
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
        {/* Top Two Horizontal Action Cards */}
        <div
          role="tablist"
          aria-label="Choose Registration or Login"
          className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={action === "REGISTER"}
            onClick={() => setAction("REGISTER")}
            className={`flex items-center gap-4 rounded-2xl p-4 sm:p-5 text-left transition-all bg-white ${
              action === "REGISTER"
                ? "border-2 border-[#194350] shadow-sm"
                : "border border-[#9DBEB8]/70 hover:border-[#194350]/50"
            }`}
          >
            <div
              className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                action === "REGISTER"
                  ? "bg-[#194350] text-white"
                  : "bg-[#FFC2B4] text-[#194350]"
              }`}
            >
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display text-base font-bold text-[#194350]">
                Register New Center / Tutor
              </div>
              <p className="mt-0.5 text-xs text-[#306270]">
                Onboard your coaching institute, classes, and subjects.
              </p>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={action === "LOGIN"}
            onClick={() => setAction("LOGIN")}
            className={`flex items-center gap-4 rounded-2xl p-4 sm:p-5 text-left transition-all bg-white ${
              action === "LOGIN"
                ? "border-2 border-[#194350] shadow-sm"
                : "border border-[#9DBEB8]/70 hover:border-[#194350]/50"
            }`}
          >
            <div
              className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                action === "LOGIN"
                  ? "bg-[#194350] text-white"
                  : "bg-[#FFC2B4] text-[#194350]"
              }`}
            >
              <LogIn className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display text-base font-bold text-[#194350]">
                Coaching Center / Tutor Log In
              </div>
              <p className="mt-0.5 text-xs text-[#306270]">
                Sign in to manage mock tests and issue Student IDs.
              </p>
            </div>
          </button>
        </div>

        {/* Main White Rounded Container */}
        <div className="w-full rounded-2xl border border-[#9DBEB8]/60 bg-white p-6 sm:p-8 lg:p-10 shadow-sm">
          {action === "REGISTER" ? (
            <RegisterForm
              key="gateway-register"
              platformName={platformName}
              platformTagline={platformTagline}
              platformLogoUrl={platformLogoUrl}
              initialOrgType={category}
              onOrgTypeChange={setCategory}
              embedded
            />
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#9DBEB8]/40 pb-5">
                <div>
                  <h1 className="text-2xl sm:text-[28px] font-display font-bold tracking-tight text-[#194350]">
                    {category === "COACHING_CENTRE"
                      ? "Coaching Center Log In"
                      : "Private Tuition Teacher Log In"}
                  </h1>
                  <p className="mt-1 text-sm text-[#245361]">
                    Sign in using your registered email or permanent Admin ID.
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Account type"
                  className="inline-flex rounded-xl bg-[#9DBEB8]/25 p-1 border border-[#9DBEB8]/50 shrink-0 self-start"
                >
                  <button
                    type="button"
                    onClick={() => setCategory("COACHING_CENTRE")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      category === "COACHING_CENTRE"
                        ? "bg-[#194350] text-white shadow-sm"
                        : "text-[#194350] hover:bg-white/60"
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Coaching Center
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategory("PRIVATE_TUTOR")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      category === "PRIVATE_TUTOR"
                        ? "bg-[#194350] text-white shadow-sm"
                        : "text-[#194350] hover:bg-white/60"
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Private Teacher
                  </button>
                </div>
              </div>

              <div className="w-full">
                <LoginForm
                  key={`login-${category}`}
                  platformName={platformName}
                  platformTagline={platformTagline}
                  platformLogoUrl={platformLogoUrl}
                  isDev={isDev}
                  initialPortal={category}
                  embedded
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
