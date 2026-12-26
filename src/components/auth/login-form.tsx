"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  UserRound,
  Lock,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { BrandLogo } from "@/components/ui/brand-logo";
import { PotionActionButton } from "@/components/ui/potion-action-button";

type PortalTab = "ALL" | "COACHING_CENTRE" | "PRIVATE_TUTOR" | "STUDENT";

function portalFromParam(param: string | null): PortalTab {
  if (param === "coaching" || param === "COACHING_CENTRE") return "COACHING_CENTRE";
  if (param === "tutor" || param === "PRIVATE_TUTOR") return "PRIVATE_TUTOR";
  if (param === "student" || param === "STUDENT") return "STUDENT";
  return "ALL";
}

export function LoginForm({
  platformName,
  platformTagline,
  platformLogoUrl,
  isDev,
  initialPortal,
  embedded = false,
}: {
  platformName: string;
  platformTagline: string;
  platformLogoUrl?: string;
  isDev: boolean;
  initialPortal?: PortalTab;
  embedded?: boolean;
}) {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [portalTab, setPortalTab] = React.useState<PortalTab>(
    () => initialPortal ?? portalFromParam(searchParams.get("portal"))
  );
  React.useEffect(() => {
    if (initialPortal) {
      setPortalTab(initialPortal);
    } else {
      setPortalTab(portalFromParam(searchParams.get("portal")));
    }
  }, [initialPortal, searchParams]);

  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<{
    username?: string;
    password?: string;
  }>({});

  const usernameRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);

  const portalMeta = {
    ALL: {
      heading: "Sign in to your portal",
      sub: "Platform Owner, Coaching Centre Admins, Private Teachers, and Students.",
      label: "Email, Username, Admin ID, or Student ID",
      placeholder: "e.g. name@domain.com or ADM-CC-...",
      hint: "Sign in with your registered email address or assigned ID",
    },
    COACHING_CENTRE: {
      heading: "Coaching Centre Login",
      sub: "Sign in using your Coaching Centre email or permanent Admin ID.",
      label: "Email or Unique Admin ID",
      placeholder: "e.g. admin@institute.edu or ADM-CC-...",
      hint: "Enter your Coaching Centre email address or permanent Admin ID",
    },
    PRIVATE_TUTOR: {
      heading: "Private Tuition Teacher Login",
      sub: "Sign in using your email or permanent Private Teacher Admin ID.",
      label: "Email or Unique Admin ID",
      placeholder: "e.g. tutor@domain.com or ADM-PT-...",
      hint: "Enter your registered email address or permanent Admin ID",
    },
    STUDENT: {
      heading: "Student Login",
      sub: "Sign in using your Student Email or Unique Student ID.",
      label: "Email or Unique Student ID",
      placeholder: "e.g. student@domain.com or STD-...",
      hint: "Enter your student email address or assigned Student ID",
    },
  }[portalTab];

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    const errs: { username?: string; password?: string } = {};
    if (username.trim().length < 2) {
      errs.username =
        portalTab === "STUDENT"
          ? "Enter your email or Unique Student ID."
          : portalTab === "COACHING_CENTRE" || portalTab === "PRIVATE_TUTOR"
          ? "Enter your email or Unique Admin ID."
          : "Enter your email, assigned ID, or username.";
    }
    if (password.length < 4) errs.password = "Enter your password (at least 4 chars).";
    setFieldErrors(errs);
    if (errs.username) {
      usernameRef.current?.focus();
      return;
    }
    if (errs.password) {
      passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password,
          ...(portalTab !== "ALL" ? { portal: portalTab } : {}),
        }),
      });

      const raw = await res.text();
      let data: Record<string, unknown> | null = null;
      try {
        data = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
      } catch {
        data = null;
      }

      if (!res.ok) {
        const apiError =
          data && typeof data.error === "string"
            ? data.error
            : `Sign in failed (HTTP ${res.status}). Please retry.`;
        setErrorMsg(apiError);
        setSubmitting(false);
        return;
      }

      const redirectTo =
        data && typeof data.redirectTo === "string" ? data.redirectTo : "/";
      const target =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : redirectTo;
      window.location.assign(target);
    } catch {
      setErrorMsg(
        "Unable to reach the authentication server. Confirm the server is running and try again."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full">
      <div
        className={
          embedded
            ? "bg-transparent"
            : "rounded-2xl border border-bone-400 bg-bone-50 p-6 sm:p-8 shadow-xl"
        }
      >
        {!embedded ? (
          <>
            <div className="mb-5 flex items-center justify-between gap-2">
              <BrandLogo
                name={platformName}
                subtitle={platformTagline}
                logoUrl={platformLogoUrl}
              />
              <span className="inline-flex items-center gap-1 rounded-full bg-ignition-100 border border-ignition-200 px-2.5 py-1 text-xs font-medium text-ignition-800 shrink-0">
                <ShieldCheck className="h-3.5 w-3.5 text-[#194350]" aria-hidden="true" />
                HSCBT
              </span>
            </div>

            {/* Category switcher */}
            <div
              role="tablist"
              aria-label="Select portal type"
              className="mb-5 grid grid-cols-4 gap-1 rounded-xl bg-bone-300 p-1 text-[11px] font-semibold"
            >
              {(
                [
                  ["ALL", "Owner / All"],
                  ["COACHING_CENTRE", "Coaching"],
                  ["PRIVATE_TUTOR", "Tutor"],
                  ["STUDENT", "Student"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={portalTab === id}
                  onClick={() => {
                    setPortalTab(id);
                    setErrorMsg(null);
                  }}
                  className={`rounded-lg py-1.5 px-1 transition-colors ${
                    portalTab === id
                      ? "bg-graphite-900 text-bone-100 shadow-sm"
                      : "text-graphite-600 hover:text-graphite-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        ) : null}

        {!embedded ? (
          <>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-graphite-900">
              {portalMeta.heading}
            </h2>
            <p className="mt-1.5 text-sm text-graphite-600">{portalMeta.sub}</p>
          </>
        ) : null}

        {!embedded && (portalTab === "COACHING_CENTRE" || portalTab === "PRIVATE_TUTOR") ? (
          <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-bone-300 p-1 text-xs font-semibold">
            <span className="rounded-lg bg-bone-50 py-2 text-center text-graphite-900 shadow-sm">
              Login with Admin ID
            </span>
            <Link
              href={
                portalTab === "PRIVATE_TUTOR"
                  ? "/tutor?type=PRIVATE_TUTOR&mode=register"
                  : "/tutor?type=COACHING_CENTRE&mode=register"
              }
              className="rounded-lg py-2 text-center text-graphite-600 hover:text-graphite-900 transition-colors"
            >
              Register (₹1,000/mo) &rarr;
            </Link>
          </div>
        ) : null}

        {errorMsg ? (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} method="POST" noValidate className={embedded ? "space-y-5" : "mt-6 space-y-5"}>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="login-username" className="block text-xs font-semibold text-[#194350]">
                {portalMeta.label} <span aria-hidden="true" className="text-[#FF8882]">*</span>
              </label>
              <div className="relative">
                <UserRound
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6F9B97]"
                  aria-hidden="true"
                />
                <Input
                  ref={usernameRef}
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  required
                  value={username}
                  aria-invalid={Boolean(fieldErrors.username)}
                  aria-describedby={fieldErrors.username ? "username-error" : "username-hint"}
                  className="pl-10 bg-white border-[#9DBEB8]/70 focus:border-[#194350]"
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (fieldErrors.username) {
                      setFieldErrors((prev) => ({ ...prev, username: undefined }));
                    }
                  }}
                  placeholder={portalMeta.placeholder}
                />
              </div>
              {fieldErrors.username ? (
                <p id="username-error" className="text-xs font-medium text-red-600">
                  {fieldErrors.username}
                </p>
              ) : (
                <p id="username-hint" className="text-xs text-[#306270]">
                  {portalMeta.hint}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-xs font-semibold text-[#194350]">
                Password <span aria-hidden="true" className="text-[#FF8882]">*</span>
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6F9B97]"
                  aria-hidden="true"
                />
                <Input
                  ref={passwordRef}
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  value={password}
                  aria-invalid={Boolean(fieldErrors.password)}
                  className="pl-10 pr-12 bg-white border-[#9DBEB8]/70 focus:border-[#194350]"
                  placeholder="Enter your password"
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-[#306270] hover:bg-[#9DBEB8]/20 hover:text-[#194350]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password ? (
                <p className="text-xs font-medium text-red-600">{fieldErrors.password}</p>
              ) : null}
            </div>
          </div>

          <PotionActionButton
            type="submit"
            loading={submitting}
          >
            {submitting ? "Signing in..." : "Sign In"}
          </PotionActionButton>
        </form>

        {!embedded ? (
          <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500 space-y-2">
          {portalTab === "COACHING_CENTRE" ? (
            <p>
              New Coaching Centre?{" "}
              <Link
                href="/register?type=COACHING_CENTRE"
                className="font-semibold text-blue-600 hover:underline"
              >
                Register as Coaching Centre (₹1,000/month)
              </Link>
            </p>
          ) : portalTab === "PRIVATE_TUTOR" ? (
            <p>
              New Private Tuition Teacher?{" "}
              <Link
                href="/register?type=PRIVATE_TUTOR"
                className="font-semibold text-blue-600 hover:underline"
              >
                Register as Private Tuition Teacher (₹1,000/month)
              </Link>
            </p>
          ) : portalTab === "STUDENT" ? (
            <p>
              Student accounts are created by your Coaching Centre or Private Tuition Teacher.
              Contact your administrator if you need your Unique Student ID or password reset.
            </p>
          ) : (
            <p>
              New institution or private teacher?{" "}
              <Link
                href="/register?type=COACHING_CENTRE"
                className="font-semibold text-blue-600 hover:underline"
              >
                Register here (₹1,000/month)
              </Link>
              .
            </p>
          )}
          {isDev ? (
            <p className="rounded-md bg-slate-50 p-2.5 text-slate-600 border border-slate-200">
              <strong className="text-navy-900">Dev Mode:</strong> Seeded owner, coaching
              centre, private tutor, and student accounts are documented in{" "}
              <code className="font-mono">README.md</code>.
            </p>
          ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
