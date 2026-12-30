"use client";

import * as React from "react";
import Link from "next/link";
import gsap from "gsap";
import {
  ArrowRight,
  ArrowDown,
  Building2,
  UserCheck,
  BookOpenCheck,
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
  Menu,
  X,
} from "lucide-react";
import StrokeText from "@/components/ui/StrokeText";
import ScrollFloat from "@/components/ui/ScrollFloat";
import { MagneticButton } from "@/components/ui/magnetic-button";

interface StoryScene {
  id: number;
  videoSrc: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
}

interface PortalSlide {
  step: string;
  label: string;
  subtitle: string;
  title: string;
  description: string;
  videoSrc: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}

const STORY_SCENES: StoryScene[] = [
  {
    id: 1,
    videoSrc: "/media/scene-1.mp4",
    title: "Multi-Tenant Exam\nPlatform",
    description:
      "Online test with live proctoring, OCR authoring with easy login starting at ₹1,000/month.",
    ctaLabel: "Register or Login as a Tutor",
    ctaHref: "/tutor",
  },
  {
    id: 2,
    videoSrc: "/media/scene-2.mp4",
    title: "NTA-Grade\nCBT Engine",
    description:
      "Server-synced timer, 5-state palette, MCQs & numerical tests in real time.",
    ctaLabel: "Register or Login as a Tutor",
    ctaHref: "/tutor",
  },
  {
    id: 3,
    videoSrc: "/media/scene-3.mp4",
    title: "Anti-Cheating\nProctor",
    description:
      "Instant alerts & strict auto-submit on tab switch, blur, or fullscreen exit.",
    ctaLabel: "Register or Login as a Tutor",
    ctaHref: "/tutor",
  },
  {
    id: 4,
    videoSrc: "/media/scene-4.mp4",
    title: "KaTeX & OCR\nAuthoring",
    description:
      "Upload PDF papers with formulas, diagrams & quick teacher verification.",
    ctaLabel: "Register or Login as a Tutor",
    ctaHref: "/tutor",
  },
  {
    id: 5,
    videoSrc: "/media/scene-5.mp4",
    title: "Isolated Coaching\nPortals",
    description:
      "Dedicated classes, batches & permanent unique IDs for every institute.",
    ctaLabel: "Register or Login as a Tutor",
    ctaHref: "/tutor",
  },
  {
    id: 6,
    videoSrc: "/media/scene-6.mp4",
    title: "Live Proctor\nDesk",
    description:
      "Track active students, live timers & violation alerts from one view.",
    ctaLabel: "Register or Login as a Tutor",
    ctaHref: "/tutor",
  },
  {
    id: 7,
    videoSrc: "/media/scene-7.mp4",
    title: "Instant\nScorecards",
    description:
      "Automated positive, negative & partial marking with instant rank & CSV export.",
    ctaLabel: "Student Login",
    ctaHref: "/login?portal=student",
  },
  {
    id: 8,
    videoSrc: "/media/scene-8.mp4",
    title: "Built for\nJEE & NEET",
    description:
      "Real exam CBT practice for coaching centres, private tutors & students.",
    ctaLabel: "Explore Portals Below",
    ctaHref: "#portal-walkthrough",
  },
];

const PORTAL_SLIDES: PortalSlide[] = [
  {
    step: "01",
    label: "Anti-Cheating",
    subtitle: "",
    title: "Anti-Cheating Exam Platform",
    description: "Strict tab-switch & fullscreen guard for secure online tests.",
    videoSrc: "/media/proctored-exam.mp4",
    primaryLabel: "Student Login",
    primaryHref: "/login?portal=student",
  },
  {
    step: "02",
    label: "Coaching & Tutor",
    subtitle: "",
    title: "Plans From ₹1,000",
    description:
      "₹1,000/mo (50 students) or 100-student plans at ₹1,500/mo, ₹2,399/2 mos & ₹3,000/3 mos.",
    videoSrc: "/media/teachers-organization.mp4",
    primaryLabel: "Register or Login as a Tutor",
    primaryHref: "/tutor",
  },
  {
    step: "03",
    label: "JEE & NEET",
    subtitle: "",
    title: "JEE & NEET Pattern Online Tests",
    description: "Conduct JEE pattern & NEET pattern online examinations.",
    videoSrc: "/media/scene-3.mp4",
    primaryLabel: "Register or Login as a Tutor",
    primaryHref: "/tutor",
  },
  {
    step: "04",
    label: "Student CBT",
    subtitle: "",
    title: "Online JEE & NEET Practice",
    description: "Real CBT test workspace with live timer and instant scorecards.",
    videoSrc: "/media/scene-4.mp4",
    primaryLabel: "Student Login",
    primaryHref: "/login?portal=student",
  },
  {
    step: "05",
    label: "Isolated Portals",
    subtitle: "",
    title: "Dedicated Batches & Unique IDs",
    description: "Every institute and private tutor gets an isolated test portal.",
    videoSrc: "/media/scene-5.mp4",
    primaryLabel: "Register or Login as a Tutor",
    primaryHref: "/tutor",
  },
];

export function ScrollStoryLanding({
  platformName,
  platformTagline,
  heroLogoUrl,
}: {
  platformName: string;
  platformTagline: string;
  heroLogoUrl: string;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [activeNavIdx, setActiveNavIdx] = React.useState(0);
  const [desktopSceneIdx, setDesktopSceneIdx] = React.useState(0);
  const [activeSlideIdx, setActiveSlideIdx] = React.useState(0);
  const [mobileSceneIdx, setMobileSceneIdx] = React.useState(0);
  const [reducedMotion, setReducedMotion] = React.useState(false);

  const rootRef = React.useRef<HTMLDivElement | null>(null);

  const desktopTrackRef = React.useRef<HTMLDivElement | null>(null);
  const desktopVideoRefs = React.useRef<(HTMLVideoElement | null)[]>([]);
  const mobileVideoRefs = React.useRef<(HTMLVideoElement | null)[]>([]);
  const portalVideoRefs = React.useRef<(HTMLVideoElement | null)[]>([]);

  const mobileTrackRef = React.useRef<HTMLDivElement | null>(null);
  const walkthroughTrackRef = React.useRef<HTMLDivElement | null>(null);
  const slideTrackRef = React.useRef<HTMLDivElement | null>(null);
  const walkBarRef = React.useRef<HTMLDivElement | null>(null);

  const [walkthroughNearView, setWalkthroughNearView] = React.useState(false);
  const walkthroughNearRef = React.useRef(false);

  const targetWalkProg = React.useRef(0);
  const currentWalkProg = React.useRef(0);
  const reducedMotionRef = React.useRef(false);

  const metricsRef = React.useRef({
    vh: 800,
    vw: 1280,
    isMobile: false,
    mobileTop: 0,
    mobileScrollable: 1,
    desktopTop: 0,
    desktopScrollable: 1,
    walkTop: 0,
    walkScrollable: 1,
    walkMaxShift: 0,
  });

  // Sync active raw MP4 playback cleanly (playing only the active hero scene, paused in Section 09)
  const heroPausedForWalkthrough = activeNavIdx >= STORY_SCENES.length;

  React.useEffect(() => {
    desktopVideoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      if (!reducedMotion && !heroPausedForWalkthrough && idx === desktopSceneIdx) {
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    });
  }, [desktopSceneIdx, reducedMotion, heroPausedForWalkthrough]);

  React.useEffect(() => {
    mobileVideoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      if (!reducedMotion && !heroPausedForWalkthrough && idx === mobileSceneIdx) {
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    });
  }, [mobileSceneIdx, reducedMotion, heroPausedForWalkthrough]);

  // Play Section 09 walkthrough videos ONLY when near viewport & within visible cards
  React.useEffect(() => {
    portalVideoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      if (!reducedMotion && walkthroughNearView && Math.abs(idx - activeSlideIdx) <= 1) {
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    });
  }, [walkthroughNearView, activeSlideIdx, reducedMotion]);

  // Zero-reflow cached scroll choreography + on-demand horizontal track easing
  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const isReduced = mq.matches;
    setReducedMotion(isReduced);
    reducedMotionRef.current = isReduced;

    let rafId = 0;
    let measureRaf = 0;

    const applyWalkFrame = (prog: number) => {
      const m = metricsRef.current;
      if (slideTrackRef.current) {
        const shiftPx = prog * m.walkMaxShift;
        slideTrackRef.current.style.transform = `translate3d(-${shiftPx.toFixed(1)}px, 0, 0)`;
      }
      if (walkBarRef.current) {
        walkBarRef.current.style.transform = `scaleX(${prog.toFixed(4)})`;
      }
      const slideIdx = Math.min(
        PORTAL_SLIDES.length - 1,
        Math.round(prog * (PORTAL_SLIDES.length - 1))
      );
      setActiveSlideIdx((prev) => (prev !== slideIdx ? slideIdx : prev));
    };

    const stepWalk = () => {
      rafId = 0;
      const diff = targetWalkProg.current - currentWalkProg.current;
      if (reducedMotionRef.current || Math.abs(diff) <= 0.0006) {
        currentWalkProg.current = targetWalkProg.current;
        applyWalkFrame(currentWalkProg.current);
        return;
      }
      const factor = metricsRef.current.isMobile ? 0.24 : 0.16;
      currentWalkProg.current += diff * factor;
      applyWalkFrame(currentWalkProg.current);
      rafId = window.requestAnimationFrame(stepWalk);
    };

    const scheduleWalkStep = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(stepWalk);
      }
    };

    const syncFromScroll = () => {
      const m = metricsRef.current;
      const y = window.scrollY;

      if (m.isMobile) {
        const prog = Math.max(0, Math.min(1, (y - m.mobileTop) / m.mobileScrollable));
        const sIdx = Math.min(STORY_SCENES.length - 1, Math.max(0, Math.floor(prog * STORY_SCENES.length)));
        setMobileSceneIdx((prev) => (prev !== sIdx ? sIdx : prev));
        const navIdx = y >= m.walkTop - m.vh * 0.45 ? STORY_SCENES.length : sIdx;
        setActiveNavIdx((prev) => (prev !== navIdx ? navIdx : prev));
      } else {
        const prog = Math.max(0, Math.min(1, (y - m.desktopTop) / m.desktopScrollable));
        const dIdx = Math.min(STORY_SCENES.length - 1, Math.max(0, Math.floor(prog * STORY_SCENES.length)));
        setDesktopSceneIdx((prev) => (prev !== dIdx ? dIdx : prev));
        const navIdx = y >= m.walkTop - m.vh * 0.45 ? STORY_SCENES.length : dIdx;
        setActiveNavIdx((prev) => (prev !== navIdx ? navIdx : prev));
      }

      const nearWalk = y + m.vh * 1.35 >= m.walkTop && y <= m.walkTop + m.walkScrollable + m.vh * 1.4;
      if (walkthroughNearRef.current !== nearWalk) {
        walkthroughNearRef.current = nearWalk;
        setWalkthroughNearView(nearWalk);
      }

      const nextWalkTarget = Math.max(0, Math.min(1, (y - m.walkTop) / m.walkScrollable));
      if (Math.abs(nextWalkTarget - targetWalkProg.current) > 0.0002) {
        targetWalkProg.current = nextWalkTarget;
        if (reducedMotionRef.current) {
          currentWalkProg.current = nextWalkTarget;
          applyWalkFrame(nextWalkTarget);
        } else {
          scheduleWalkStep();
        }
      }
    };

    const measureMetrics = () => {
      const vh = window.innerHeight || 1;
      const vw = window.innerWidth || 1280;
      const y = window.scrollY;
      const mEl = mobileTrackRef.current;
      const dEl = desktopTrackRef.current;
      const wEl = walkthroughTrackRef.current;
      const sEl = slideTrackRef.current;

      const mTop = mEl ? mEl.getBoundingClientRect().top + y : 0;
      const mScroll = mEl ? Math.max(1, mEl.offsetHeight - vh) : 1;
      const dTop = dEl ? dEl.getBoundingClientRect().top + y : 0;
      const dScroll = dEl ? Math.max(1, dEl.offsetHeight - vh) : 1;
      const wTop = wEl ? wEl.getBoundingClientRect().top + y : 0;
      const wScroll = wEl ? Math.max(1, wEl.offsetHeight - vh) : 1;
      const wMaxShift = sEl ? Math.max(0, sEl.scrollWidth - vw) : 0;

      metricsRef.current = {
        vh,
        vw,
        isMobile: vw < 1024,
        mobileTop: mTop,
        mobileScrollable: mScroll,
        desktopTop: dTop,
        desktopScrollable: dScroll,
        walkTop: wTop,
        walkScrollable: wScroll,
        walkMaxShift: wMaxShift,
      };
      syncFromScroll();
      applyWalkFrame(currentWalkProg.current);
    };

    const onResize = () => {
      if (measureRaf) window.cancelAnimationFrame(measureRaf);
      measureRaf = window.requestAnimationFrame(measureMetrics);
    };

    measureMetrics();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    if (ro) {
      if (slideTrackRef.current) ro.observe(slideTrackRef.current);
      if (walkthroughTrackRef.current) ro.observe(walkthroughTrackRef.current);
    }

    window.addEventListener("scroll", syncFromScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    const ctx = gsap.context(() => {
      if (!isReduced) {
        gsap.from(".lc-hero-enter", {
          y: 22,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform",
        });
      }
    }, rootRef);

    return () => {
      ctx.revert();
      window.removeEventListener("scroll", syncFromScroll);
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      if (measureRaf) window.cancelAnimationFrame(measureRaf);
    };
  }, []);

  const scrollToEl = React.useCallback((targetEl: HTMLElement | null) => {
    if (!targetEl) return;
    targetEl.scrollIntoView({
      behavior: reducedMotionRef.current ? "auto" : "smooth",
      block: "start",
    });
  }, []);

  const scrollToSection = React.useCallback(
    (idx: number) => {
      const isMobile = typeof window !== "undefined" && window.innerWidth < 1024;
      if (idx >= STORY_SCENES.length) {
        scrollToEl(walkthroughTrackRef.current);
        return;
      }
      const track = isMobile ? mobileTrackRef.current : desktopTrackRef.current;
      if (!track) return;
      const vh = window.innerHeight || 1;
      const scrollable = Math.max(1, track.offsetHeight - vh);
      const startTop = track.getBoundingClientRect().top + window.scrollY;
      const top = startTop + (idx / STORY_SCENES.length) * scrollable + 2;
      window.scrollTo({
        top,
        behavior: reducedMotionRef.current ? "auto" : "smooth",
      });
    },
    [scrollToEl]
  );

  const scrollToSlide = React.useCallback((slideIdx: number) => {
    const walkEl = walkthroughTrackRef.current;
    if (!walkEl) return;
    const vh = window.innerHeight || 1;
    const scrollable = Math.max(1, walkEl.offsetHeight - vh);
    const startTop = walkEl.getBoundingClientRect().top + window.scrollY;
    const fraction = slideIdx / (PORTAL_SLIDES.length - 1);
    const top = startTop + fraction * scrollable;
    window.scrollTo({
      top,
      behavior: reducedMotionRef.current ? "auto" : "smooth",
    });
  }, []);

  const activeMobileScene = STORY_SCENES[mobileSceneIdx] || STORY_SCENES[0];
  const activeDesktopScene = STORY_SCENES[desktopSceneIdx] || STORY_SCENES[0];

  return (
    <div ref={rootRef} className="relative w-full bg-[#EFE5D1] text-[#1A1A1A]">
      {/* Minimal Pill Navbar */}
      <header className="fixed top-0 left-0 right-0 z-50 px-4 sm:px-8 lg:px-14 py-3.5 sm:py-5 pointer-events-none">
        <nav
          aria-label="Primary navigation"
          className="flex items-center justify-between max-w-[1600px] mx-auto pointer-events-auto"
        >
          {/* Left: Clean Transparent HSCBT Brand Pill */}
          <Link
            href="/"
            aria-label={`${platformName} Home`}
            className="inline-flex items-center px-3.5 sm:px-4 py-1.5 rounded-full bg-[#F5EFE6]/95 border border-[#1A1A1A]/10 shadow-sm hover:scale-[1.03] transition-transform"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={heroLogoUrl}
              alt={`${platformName} — Secure Online Testing`}
              className="h-8 sm:h-9 w-auto object-contain select-none"
            />
          </Link>

          {/* Center Translucent Pill Links */}
          <div className="hidden md:flex items-center gap-5 px-5 py-2 rounded-full bg-[#F5EFE6]/95 border border-[#1A1A1A]/10 shadow-sm text-[12px] lg:text-[13px] font-medium whitespace-nowrap">
            <Link
              href="/tutor"
              className="text-[#5C554E] hover:text-[#1A1A1A] transition-colors"
            >
              Register or Login as a Tutor
            </Link>
            <span aria-hidden="true" className="text-[#1A1A1A]/20">&middot;</span>
            <Link
              href="/login?portal=student"
              className="text-[#5C554E] hover:text-[#1A1A1A] transition-colors"
            >
              Student Login
            </Link>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <MagneticButton strength={0.5} maxDistance={48}>
              <Link
                href="/tutor"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-5 sm:py-2.5 rounded-full text-[11px] sm:text-[12px] font-semibold tracking-wide text-[#F5EFE6] bg-[#1A1A1A] hover:bg-[#3D2B1F] shadow-sm transition-all whitespace-nowrap"
              >
                <span>Register or Login</span>
                <span className="text-[#D4B882] font-mono text-[10px] sm:text-[11px]">
                  From ₹1,000
                </span>
              </Link>
            </MagneticButton>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="md:hidden p-2 rounded-full bg-[#F5EFE6]/95 border border-[#1A1A1A]/15 text-[#1A1A1A]"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </nav>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen ? (
          <div className="md:hidden mt-3 p-5 rounded-2xl bg-[#F5EFE6]/95 border border-[#1A1A1A]/15 shadow-xl pointer-events-auto flex flex-col gap-2.5 text-sm">
            <Link
              href="/tutor"
              onClick={() => setMobileMenuOpen(false)}
              className="font-semibold text-[#1A1A1A] py-1.5 border-b border-[#1A1A1A]/10"
            >
              Register or Login as a Tutor (From ₹1,000)
            </Link>
            <Link
              href="/login?portal=student"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 py-2.5 rounded-full text-center font-semibold bg-[#1A1A1A] text-[#F5EFE6]"
            >
              Student Login
            </Link>
          </div>
        ) : null}
      </header>

      <main id="main-content">
        {/* ═════════════════════════════════════════════════════════════════════
            MOBILE ONLY (< lg): SHARP UNBLURRED RAW MP4 CYCLORAMA
        ═════════════════════════════════════════════════════════════════════ */}
        <div
          ref={mobileTrackRef}
          className="lg:hidden relative h-[520vh] w-full bg-[#EFE5D1]"
        >
          <section className="sticky top-0 full-dvh w-full overflow-hidden bg-black">
            {STORY_SCENES.map((scene, idx) => {
              if (Math.abs(idx - mobileSceneIdx) > 1) return null;
              const isCurrent = mobileSceneIdx === idx;
              return (
                <video
                  key={scene.id}
                  ref={(el) => {
                    mobileVideoRefs.current[idx] = el;
                  }}
                  src={scene.videoSrc}
                  muted
                  loop
                  playsInline
                  autoPlay={!reducedMotion && !heroPausedForWalkthrough && isCurrent}
                  preload={isCurrent ? "auto" : "metadata"}
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                    isCurrent ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
                  }`}
                />
              );
            })}

            <div className="relative z-20 h-full w-full px-4 pt-20 pb-4 flex flex-col justify-end">
              <div className="rounded-2xl bg-[#F5EFE6]/82 px-4 py-3.5 border border-[#1A1A1A]/20 shadow-lg space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <StrokeText
                      key={`mob-stroke-${activeMobileScene.id}`}
                      text={activeMobileScene.title}
                      strokeColor="#1A1A1A"
                      fillColor="#1A1A1A"
                      strokeStyle="solid"
                      strokeWidth={1.1}
                      drawDuration={0.7}
                      fillDelay={0.08}
                      stagger={0.025}
                      ease="power2.out"
                      trigger="mount"
                      fillMode="wipe"
                      wipeFrom="left"
                      fontSize={22}
                      fontWeight={800}
                      fontFamily="Georgia, 'Times New Roman', ui-serif, serif"
                      letterSpacing={-0.4}
                      align="left"
                      hoverRedraw={true}
                    />
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {STORY_SCENES.map((sc, sIdx) => (
                      <button
                        key={sc.id}
                        type="button"
                        aria-label={`Slide ${sIdx + 1}`}
                        onClick={() => scrollToSection(sIdx)}
                        className={`h-2.5 rounded-full transition-all ${
                          mobileSceneIdx === sIdx
                            ? "w-5 bg-[#1A1A1A]"
                            : "w-2.5 bg-[#1A1A1A]/25"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <ScrollFloat
                  key={`mob-float-${activeMobileScene.id}`}
                  as="p"
                  playOnMount
                  effect="float"
                  splitBy="words"
                  direction="up"
                  animationDuration={0.65}
                  ease="back.out(1.3)"
                  stagger={0.025}
                  distance={45}
                  stretch={1.4}
                  containerClassName="!my-0"
                  textClassName="text-[13px] font-bold text-[#1A1A1A] leading-snug text-left"
                >
                  {activeMobileScene.description}
                </ScrollFloat>

                <div className="flex flex-wrap items-center gap-2">
                  <MagneticButton strength={0.45} maxDistance={40}>
                    <Link
                      href={activeMobileScene.ctaHref}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-[#1A1A1A] text-[#F5EFE6]"
                    >
                      <span>{activeMobileScene.ctaLabel}</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  </MagneticButton>
                  {activeMobileScene.ctaHref !== "/login?portal=student" ? (
                    <Link
                      href="/login?portal=student"
                      className="inline-flex items-center px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white border border-[#1A1A1A]/15 text-[#1A1A1A]"
                    >
                      Student Login
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* ═════════════════════════════════════════════════════════════════════
            DESKTOP (lg+): STATIONARY LEFT TRANSLUCENT CARD + 8 RAW MP4 SCENES
        ═════════════════════════════════════════════════════════════════════ */}
        <div
          ref={desktopTrackRef}
          className="hidden lg:block relative h-[760vh] w-full bg-[#EFE5D1]"
        >
          <section className="sticky top-0 h-screen w-full overflow-hidden flex items-center bg-black">
            {/* Exact Raw MP4 Videos — mount only active ± 1 scene to keep GPU memory & frame rate silky */}
            {STORY_SCENES.map((scene, idx) => {
              if (Math.abs(idx - desktopSceneIdx) > 1) return null;
              const isCurrent = desktopSceneIdx === idx;
              return (
                <video
                  key={scene.id}
                  ref={(el) => {
                    desktopVideoRefs.current[idx] = el;
                  }}
                  src={scene.videoSrc}
                  muted
                  loop
                  playsInline
                  autoPlay={!reducedMotion && !heroPausedForWalkthrough && isCurrent}
                  preload={isCurrent || idx === desktopSceneIdx + 1 ? "auto" : "metadata"}
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                    isCurrent ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
                  }`}
                />
              );
            })}

            <div className="relative z-20 w-full max-w-[1600px] mx-auto px-14 h-full pt-24 pb-8 flex flex-col justify-end">
              {/* Bottom Row: Keep Scrolling on Bottom-Left + Stationary Translucent Card at Bottom-Right (Keep Scrolling corner) */}
              <div className="flex items-end justify-between gap-6">
                <button
                  type="button"
                  onClick={() =>
                    scrollToSection(Math.min(STORY_SCENES.length, desktopSceneIdx + 1))
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F5EFE6]/92 border border-[#1A1A1A]/15 text-[11px] font-mono text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-[#F5EFE6] transition-colors font-semibold shadow-sm shrink-0"
                >
                  <span>
                    {desktopSceneIdx < STORY_SCENES.length - 1
                      ? "Keep Scrolling"
                      : "Portal Walkthrough Below"}
                  </span>
                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                {/* Stationary Bottom-Right Translucent Card */}
                <div className="lc-hero-enter w-full max-w-[440px] rounded-2xl bg-[#F5EFE6]/78 border border-[#1A1A1A]/20 p-6 xl:p-7 shadow-2xl">
                  <div className="mb-3">
                    <StrokeText
                      key={`desk-stroke-${activeDesktopScene.id}`}
                      text={activeDesktopScene.title}
                      strokeColor="#1A1A1A"
                      fillColor="#1A1A1A"
                      strokeStyle="solid"
                      strokeWidth={1.3}
                      dashLength={10}
                      drawDuration={0.75}
                      fillDelay={0.08}
                      stagger={0.025}
                      ease="power2.out"
                      trigger="mount"
                      fillMode="wipe"
                      wipeFrom="left"
                      fontSize={32}
                      fontWeight={800}
                      fontFamily="Georgia, 'Times New Roman', ui-serif, serif"
                      letterSpacing={-0.6}
                      align="left"
                      hoverRedraw={true}
                    />
                  </div>

                  <ScrollFloat
                    key={`desk-float-${activeDesktopScene.id}`}
                    as="p"
                    playOnMount
                    effect="float"
                    splitBy="words"
                    direction="up"
                    order="start"
                    animationDuration={0.5}
                    ease="back.out(1.3)"
                    stagger={0.025}
                    distance={36}
                    stretch={1.25}
                    containerClassName="!mt-0 !mb-5"
                    textClassName="text-[15px] xl:text-[17px] font-bold text-[#1A1A1A] leading-snug text-left"
                  >
                    {activeDesktopScene.description}
                  </ScrollFloat>

                  <MagneticButton strength={0.6} maxDistance={60}>
                    <Link
                      href={activeDesktopScene.ctaHref}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-bold tracking-wide bg-[#1A1A1A] text-[#F5EFE6] hover:bg-[#3D2B1F] shadow-md transition-all"
                    >
                      <span>{activeDesktopScene.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </MagneticButton>
                </div>
              </div>
            </div>

            <div className="sr-only">Active scroll scene {desktopSceneIdx + 1}</div>
          </section>
        </div>

        {/* ═════════════════════════════════════════════════════════════════════
            SECTION 09: LIEBE CAFE HORIZONTAL PORTAL WALKTHROUGH
        ═════════════════════════════════════════════════════════════════════ */}
        <div
          id="portal-walkthrough"
          ref={walkthroughTrackRef}
          className="relative h-[300vh] lg:h-[420vh] w-full bg-[#F0EBE3]"
        >
          <section className="sticky top-0 full-dvh w-full overflow-hidden flex flex-col justify-between pt-16 sm:pt-20 lg:pt-24 pb-4 sm:pb-6 lg:pb-8">
            <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-14 flex flex-col md:flex-row md:items-end justify-between gap-2 sm:gap-4">
              <div>
                <h2 className="font-display font-black text-2xl sm:text-4xl lg:text-5xl tracking-tight text-[#1A1A1A]">
                  STEP INSIDE{" "}
                  <span className="italic font-bold text-[#3D2B1F]">
                    {platformName}
                  </span>
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] sm:text-[12px] text-[#5C554E]">
                <span className="hidden sm:inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0E7C7B]" aria-hidden="true" />
                  Strict Tenant Isolation
                </span>
                <span className="hidden sm:inline text-[#1A1A1A]/20">&bull;</span>
                <MagneticButton strength={0.5} maxDistance={48}>
                  <Link
                    href="/tutor"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full text-[11px] font-semibold bg-[#1A1A1A] text-[#F5EFE6] hover:bg-[#3D2B1F] transition-colors"
                  >
                    <Building2 className="w-3 h-3 text-[#D4B882]" aria-hidden="true" />
                    <span>Register or Login as a Tutor &bull; From ₹1,000</span>
                  </Link>
                </MagneticButton>
              </div>
            </div>

            {/* Horizontal Sliding Portal Cards using Raw MP4 Videos */}
            <div className="my-auto w-full overflow-hidden py-2 sm:py-4">
              <div
                ref={slideTrackRef}
                className="flex items-stretch gap-4 sm:gap-8 lg:gap-10 px-4 sm:px-8 lg:px-14 w-max will-change-transform"
              >
                {PORTAL_SLIDES.map((slide, sIdx) => {
                  const isFocused = sIdx === activeSlideIdx;
                  return (
                    <article
                      key={slide.step}
                      onClick={() => scrollToSlide(sIdx)}
                      className={`cursor-pointer w-[84vw] sm:w-[64vw] lg:w-[46vw] shrink-0 transition-opacity duration-300 ${
                        isFocused ? "opacity-100" : "opacity-85"
                      }`}
                    >
                      <div className="relative rounded-3xl lg:rounded-[2rem] overflow-hidden bg-black border border-[#1A1A1A]/10 shadow-xl shadow-[#3D2B1F]/15 slide-card-h lg:h-[52vh] w-full">
                        <video
                          ref={(el) => {
                            portalVideoRefs.current[sIdx] = el;
                          }}
                          src={slide.videoSrc}
                          loop
                          muted
                          playsInline
                          preload={
                            walkthroughNearView && Math.abs(sIdx - activeSlideIdx) <= 1
                              ? "metadata"
                              : "none"
                          }
                          className="w-full h-full object-cover object-center"
                        />

                        <div className="absolute top-3.5 left-3.5 sm:top-4 sm:left-4 px-3 py-1 rounded-full bg-[#F5EFE6]/95 text-[10px] font-mono uppercase tracking-widest text-[#1A1A1A] font-bold">
                          {slide.label}
                        </div>

                        <div className="absolute bottom-3.5 left-3.5 right-3.5 sm:bottom-4 sm:left-4 sm:right-4 rounded-2xl bg-[#1A1A1A]/85 p-4 sm:p-5 text-white space-y-2">
                          <h3 className="text-lg sm:text-xl font-display font-extrabold">
                            {slide.title}
                          </h3>
                          <ScrollFloat
                            as="p"
                            playOnMount
                            effect="float"
                            splitBy="words"
                            direction="up"
                            animationDuration={0.65}
                            ease="back.out(1.3)"
                            stagger={0.03}
                            distance={50}
                            stretch={1.4}
                            containerClassName="!my-0 max-w-lg"
                            textClassName="text-xs sm:text-sm font-bold text-white/95 text-left leading-snug"
                          >
                            {slide.description}
                          </ScrollFloat>
                          <div className="flex flex-wrap gap-2 pt-0.5">
                            <MagneticButton strength={0.45} maxDistance={40}>
                              <Link
                                href={slide.primaryHref}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[11px] font-semibold bg-[#F5EFE6] text-[#1A1A1A] hover:bg-white transition-colors"
                              >
                                <span>{slide.primaryLabel}</span>
                                <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </Link>
                            </MagneticButton>
                            {slide.secondaryHref && slide.secondaryLabel ? (
                              <Link
                                href={slide.secondaryHref}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center px-3.5 py-1.5 rounded-full text-[11px] font-semibold border border-white/35 bg-black/50 text-white hover:bg-black/70 transition-colors"
                              >
                                {slide.secondaryLabel}
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}

                {/* Final Warm Cream Closing Card with HSCBT Logo */}
                <div className="w-[84vw] sm:w-[54vw] lg:w-[36vw] shrink-0 pr-4 sm:pr-6">
                  <div className="slide-card-h lg:h-[52vh] rounded-3xl lg:rounded-[2rem] bg-[#E8E0D4] border border-[#1A1A1A]/15 p-5 sm:p-8 flex flex-col justify-between shadow-xl">
                    <div className="space-y-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={heroLogoUrl}
                        alt={`${platformName} — Secure Online Testing`}
                        className="h-14 sm:h-16 w-auto object-contain"
                      />
                      <h3 className="text-xl sm:text-3xl font-display font-bold text-[#1A1A1A] leading-tight">
                        Launch from{" "}
                        <span className="italic text-[#3D2B1F]">₹1,000/month</span>
                      </h3>
                      <ScrollFloat
                        as="p"
                        playOnMount
                        effect="float"
                        splitBy="words"
                        direction="up"
                        animationDuration={0.7}
                        ease="back.out(1.3)"
                        stagger={0.025}
                        distance={45}
                        stretch={1.4}
                        containerClassName="!my-0"
                        textClassName="text-[12px] sm:text-[13px] font-medium text-[#5C554E] leading-relaxed text-left"
                      >
                        Coaching Centres, Private Tuition Teachers, and Students—every portal is
                        strictly isolated with permanent unique IDs and anti-cheat CBT telemetry.
                      </ScrollFloat>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <MagneticButton strength={0.5} maxDistance={48}>
                        <Link
                          href="/tutor"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[11px] font-semibold bg-[#1A1A1A] text-[#F5EFE6] hover:bg-[#3D2B1F] transition-colors"
                        >
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Register or Login as a Tutor</span>
                        </Link>
                      </MagneticButton>
                      <Link
                        href="/login?portal=student"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[11px] font-semibold border border-[#1A1A1A]/20 text-[#1A1A1A] hover:bg-[#1A1A1A]/5 transition-colors"
                      >
                        <BookOpenCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Student Login</span>
                      </Link>
                      <Link
                        href="/login"
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-full text-[11px] font-medium text-[#3D2B1F] hover:underline"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Platform Owner</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Progress + Clickable Slide Chips */}
            <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-14 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-4 text-[10px] sm:text-[11px] font-mono text-[#5C554E]">
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <span className="font-semibold text-[#1A1A1A] shrink-0">
                  SLIDE 0{activeSlideIdx + 1} / 0{PORTAL_SLIDES.length}
                </span>
                <div className="flex-1 sm:w-44 h-[2px] bg-[#1A1A1A]/15 rounded-full overflow-hidden">
                  <div
                    ref={walkBarRef}
                    className="h-full w-full bg-[#1A1A1A] origin-left will-change-transform"
                    style={{ transform: "scaleX(0)" }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto max-w-full pb-1">
                {PORTAL_SLIDES.map((s, sIdx) => (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => scrollToSlide(sIdx)}
                    className={`px-2.5 sm:px-3 py-1 rounded-full transition-colors whitespace-nowrap ${
                      activeSlideIdx === sIdx
                        ? "bg-[#1A1A1A] text-[#F5EFE6] font-semibold"
                        : "bg-[#E8E0D4] text-[#5C554E] hover:text-[#1A1A1A]"
                    }`}
                  >
                    {s.step} {s.label}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => scrollToSection(0)}
                  className="ml-1 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E8E0D4] border border-[#1A1A1A]/15 text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-[#F5EFE6] transition-colors shrink-0"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Top</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Desktop Right-Edge Chapter Dots */}
      <div
        aria-label="Scene chapter progress"
        className="hidden lg:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col items-end gap-2.5"
      >
        {[
          ...STORY_SCENES.map((s, i) => ({
            key: String(s.id),
            label: s.title.replace(/\n/g, " "),
            index: i,
          })),
          { key: "portals", label: "Portals", index: STORY_SCENES.length },
        ].map((item) => {
          const isCurrent = item.index === activeNavIdx;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => scrollToSection(item.index)}
              aria-label={item.label}
              title={item.label}
              className="group flex items-center justify-end p-0.5 focus:outline-none"
            >
              <span
                className={`block rounded-full transition-all duration-300 ${
                  isCurrent
                    ? "w-2.5 h-6 bg-[#1A1A1A]"
                    : "w-2 h-2 bg-[#1A1A1A]/25 group-hover:bg-[#1A1A1A]/65"
                }`}
              />
            </button>
          );
        })}
      </div>

      <footer className="border-t border-[#1A1A1A]/10 bg-[#E8E0D4] py-6 text-xs text-[#5C554E]">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 sm:px-8 lg:px-14">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={heroLogoUrl}
              alt={`${platformName} logo`}
              className="h-9 sm:h-10 w-auto object-contain"
            />
            <span>
              &copy; {new Date().getFullYear()} {platformName} &bull; {platformTagline}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-medium text-[#1A1A1A]">
            <Link href="/tutor" className="hover:underline">
              Register or Login as a Tutor
            </Link>
            <Link href="/login?portal=student" className="hover:underline">
              Student Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
