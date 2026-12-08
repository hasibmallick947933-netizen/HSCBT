import * as React from "react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  name?: string;
  subtitle?: string;
  logoUrl?: string;
  compact?: boolean;
  dark?: boolean;
  className?: string;
}

export function BrandLogo({
  name = "ExamGrid",
  subtitle = "Multi-Tenant CBT Platform",
  logoUrl,
  compact = false,
  dark = false,
  className,
}: BrandLogoProps) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={`${name} logo`}
          className={cn(
            "h-10 w-auto max-w-[130px] shrink-0 object-contain",
            dark && "rounded-full bg-[#FFC2B4] px-3 py-1 shadow-sm"
          )}
        />
      ) : (
        <div
          aria-hidden="true"
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold tracking-tight shadow-sm",
            dark ? "bg-[#FF8882] text-graphite-900" : "bg-graphite-900 text-bone-200"
          )}
        >
          {initials || "EG"}
        </div>
      )}
      {!compact ? (
        <div className="min-w-0 leading-none">
          <span
            className={cn(
              "block truncate text-base font-bold tracking-tight",
              dark ? "text-bone-200" : "text-graphite-900"
            )}
          >
            {name}
          </span>
          <span
            className={cn(
              "block truncate text-[11px] font-medium tracking-wide uppercase mt-0.5",
              dark ? "text-[#FFC2B4]" : "text-graphite-500"
            )}
          >
            {subtitle}
          </span>
        </div>
      ) : null}
    </div>
  );
}
