"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface FingerprintMark {
  id: number;
  x: number;
  y: number;
  angle: number;
  seed: number;
}

interface PotionActionButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  children: React.ReactNode;
}

/**
 * Generates deterministic procedural concentric fingerprint ridge arcs per press seed.
 */
function buildFingerprintRidges(seed: number): { d: string; opacity: number }[] {
  const ridges: { d: string; opacity: number }[] = [];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const rx = 5 + i * 3.1;
    const ry = 7 + i * 3.9;
    const jitter = ((seed * (i + 3)) % 5) - 2;
    const yOffset = (i % 2 === 0 ? 1 : -1) * 0.6;
    const startX = -rx + 1.2;
    const endX = rx - 1.2;
    const topY = -ry * 0.55 + yOffset;
    const botY = ry * 0.65 + yOffset;
    // Split open-ended whorl arcs for an authentic procedural fingerprint look
    ridges.push({
      d: `M ${startX.toFixed(1)} ${topY.toFixed(1)} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${endX.toFixed(1)} ${(topY + jitter * 0.35).toFixed(1)}`,
      opacity: 0.85 - i * 0.1,
    });
    ridges.push({
      d: `M ${(endX - 0.6).toFixed(1)} ${botY.toFixed(1)} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${(startX + 0.6).toFixed(1)} ${(botY - jitter * 0.25).toFixed(1)}`,
      opacity: 0.72 - i * 0.08,
    });
  }
  return ridges;
}

/**
 * Sculpted dark CTA button featuring an orbitting ring, glass potion orb with rising
 * green bubbles, an opening envelope seal, and fading procedural fingerprint marks on press.
 */
export const PotionActionButton = React.forwardRef<HTMLButtonElement, PotionActionButtonProps>(
  ({ className, loading = false, disabled, children, onPointerDown, onKeyDown, ...props }, ref) => {
    const [prints, setPrints] = React.useState<FingerprintMark[]>([]);
    const [pressedOpen, setPressedOpen] = React.useState(false);
    const idCounter = React.useRef(1);
    const timersRef = React.useRef<number[]>([]);

    React.useEffect(() => {
      const timers = timersRef.current;
      return () => {
        timers.forEach((t) => window.clearTimeout(t));
      };
    }, []);

    const spawnFingerprint = React.useCallback((x: number, y: number) => {
      const id = idCounter.current++;
      const angle = ((id * 37) % 44) - 22;
      const seed = id * 17 + Math.round(x + y);
      setPrints((prev) => [...prev.slice(-5), { id, x, y, angle, seed }]);
      setPressedOpen(true);

      const tOpen = window.setTimeout(() => setPressedOpen(false), 650);
      const tClean = window.setTimeout(() => {
        setPrints((prev) => prev.filter((p) => p.id !== id));
      }, 1850);
      timersRef.current.push(tOpen, tClean);
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!disabled) {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX ? e.clientX - rect.left : rect.width * 0.5;
        const y = e.clientY ? e.clientY - rect.top : rect.height * 0.5;
        spawnFingerprint(x, y);
      }
      onPointerDown?.(e);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (!disabled && (e.key === "Enter" || e.key === " ")) {
        const rect = e.currentTarget.getBoundingClientRect();
        spawnFingerprint(rect.width * 0.5, rect.height * 0.5);
      }
      onKeyDown?.(e);
    };

    const isEnvelopeOpen = Boolean(loading || pressedOpen);

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        onPointerDown={handlePointerDown}
        onKeyDown={handleKeyDown}
        className={cn(
          "group relative isolate flex w-full min-h-[54px] items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#2B4652] bg-gradient-to-b from-[#1E2E36] via-[#131F26] to-[#0B1318] px-4 sm:px-5 py-2.5 text-sm font-semibold text-[#F7FAFA] transition-all duration-150",
          "shadow-[inset_0_1px_0_rgba(255,255,255,0.18),inset_0_-3px_0_rgba(0,0,0,0.65),0_12px_28px_-10px_rgba(16,45,55,0.65)]",
          "hover:border-[#34D399]/55 hover:from-[#22353E] hover:via-[#15242C] hover:to-[#0C161B]",
          "active:translate-y-[1.5px] active:shadow-[inset_0_2px_6px_rgba(0,0,0,0.65),0_4px_12px_-6px_rgba(16,45,55,0.6)]",
          "disabled:cursor-not-allowed disabled:opacity-65",
          className
        )}
        {...props}
      >
        {/* Subtle sculpted top sheen */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-300/45 to-transparent"
        />

        {/* Fading procedural fingerprint marks */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {prints.map((fp) => (
            <svg
              key={fp.id}
              viewBox="-26 -30 52 60"
              className="potion-fingerprint-mark absolute h-14 w-12"
              style={{
                left: `${fp.x}px`,
                top: `${fp.y}px`,
              }}
            >
              <g transform={`rotate(${fp.angle})`} fill="none" stroke="#6EE7B7" strokeWidth="1.25" strokeLinecap="round">
                {buildFingerprintRidges(fp.seed).map((r, idx) => (
                  <path key={idx} d={r.d} strokeOpacity={r.opacity} />
                ))}
              </g>
            </svg>
          ))}
        </span>

        {/* Left: Glass Potion Orb + Rising Green Bubbles + Spinning Ring */}
        <span
          aria-hidden="true"
          className="relative flex h-9 w-9 shrink-0 items-center justify-center"
        >
          {/* Spinning Outer Segmented Ring */}
          <span
            className="potion-ring-spin absolute inset-0 rounded-full border border-dashed border-emerald-400/55"
            style={{
              background:
                "conic-gradient(from 0deg, rgba(110,231,183,0.75) 0deg 65deg, transparent 85deg 210deg, rgba(255,194,180,0.5) 235deg 280deg, transparent 300deg 360deg)",
              WebkitMask:
                "radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1.5px))",
              mask: "radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1.5px))",
            }}
          />

          {/* Glass Potion Orb */}
          <span className="relative h-7 w-7 overflow-hidden rounded-full border border-white/30 bg-gradient-to-b from-[#173035] to-[#071516] shadow-[inset_0_2px_4px_rgba(255,255,255,0.28),0_0_10px_rgba(16,185,129,0.45)]">
            {/* Glowing Green Elixir Liquid */}
            <span className="absolute inset-x-0 bottom-0 h-[62%] rounded-b-full bg-gradient-to-t from-[#059669] via-[#10B981] to-[#6EE7B7]/85" />
            {/* Liquid Meniscus Highlight */}
            <span className="absolute inset-x-0.5 top-[37%] h-[2px] rounded-full bg-emerald-200/80 blur-[0.3px]" />

            {/* Rising Green Bubbles */}
            <span
              className="potion-bubble absolute bottom-1 left-[24%] h-1.5 w-1.5 rounded-full bg-emerald-200/95 shadow-[0_0_4px_#6EE7B7]"
              style={{ animationDelay: "0s" }}
            />
            <span
              className="potion-bubble absolute bottom-0.5 left-[54%] h-1 w-1 rounded-full bg-emerald-100/90"
              style={{ animationDelay: "0.7s", animationDuration: "1.9s" }}
            />
            <span
              className="potion-bubble absolute bottom-1 left-[68%] h-1.5 w-1.5 rounded-full bg-emerald-300/90"
              style={{ animationDelay: "1.35s", animationDuration: "2.4s" }}
            />
            <span
              className="potion-bubble absolute bottom-0 left-[40%] h-1 w-1 rounded-full bg-white/80"
              style={{ animationDelay: "1.8s", animationDuration: "2.1s" }}
            />

            {/* Specular Glass Dome Glint */}
            <span className="pointer-events-none absolute left-1 top-1 h-2 w-2.5 -rotate-25 rounded-full bg-white/45 blur-[0.4px]" />
          </span>
        </span>

        {/* Center: Button Text */}
        <span className="relative z-10 flex-1 text-center font-semibold tracking-wide text-[#F7FAFA]">
          {children}
        </span>

        {/* Right: Opening Envelope Seal */}
        <span
          aria-hidden="true"
          className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5 overflow-visible"
            fill="none"
          >
            {/* Emerging Inner Letter */}
            <rect
              x="5"
              y="6.5"
              width="14"
              height="10"
              rx="1.5"
              fill="#FFC2B4"
              className={cn(
                "transition-transform duration-300 ease-out",
                isEnvelopeOpen
                  ? "-translate-y-2.5"
                  : "translate-y-0.5 group-hover:-translate-y-2"
              )}
            />
            <path
              d="M8 9.5h8M8 12h5"
              stroke="#194350"
              strokeWidth="1.2"
              strokeLinecap="round"
              className={cn(
                "transition-transform duration-300 ease-out",
                isEnvelopeOpen
                  ? "-translate-y-2.5"
                  : "translate-y-0.5 group-hover:-translate-y-2"
              )}
            />

            {/* Envelope Pocket Body */}
            <path
              d="M3.5 9.5a1.5 1.5 0 0 1 1.5-1.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V9.5z"
              fill="#194350"
              stroke="#9DBEB8"
              strokeWidth="1.35"
            />
            <path
              d="M4 9.2l8 5.3 8-5.3"
              stroke="#9DBEB8"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Hinged Top Flap (opens upward on hover / press / submit) */}
            <path
              d="M3.8 8.7L12 13.8l8.2-5.1L12 5.2 3.8 8.7z"
              fill="#1F4F5E"
              stroke="#6EE7B7"
              strokeWidth="1.25"
              strokeLinejoin="round"
              style={{
                transformOrigin: "12px 8.6px",
              }}
              className={cn(
                "transition-transform duration-300 ease-out",
                isEnvelopeOpen
                  ? "[transform:rotateX(168deg)]"
                  : "group-hover:[transform:rotateX(160deg)]"
              )}
            />
          </svg>
        </span>
      </button>
    );
  }
);

PotionActionButton.displayName = "PotionActionButton";
