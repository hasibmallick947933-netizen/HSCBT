"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Clock,
  ShieldAlert,
  Maximize2,
  Minimize2,
  Wifi,
  WifiOff,
  CheckCircle2,
  AlertTriangle,
  Bookmark,
  Eraser,
  ChevronLeft,
  ChevronRight,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { BrandLogo } from "@/components/ui/brand-logo";
import { MathRenderer } from "@/components/ui/math-renderer";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { formatDurationSeconds } from "@/lib/utils";
import type { QuestionPaletteStatus } from "@/models/StudentResponse";

interface ExamQuestionItem {
  orderIndex: number;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  questionId: string;
  type: "SINGLE_MCQ" | "MULTI_MCQ" | "NUMERICAL";
  prompt: string;
  imageUrl?: string;
  options: { key: string; text: string }[];
  positiveMarks: number;
  negativeMarks: number;
  response: {
    selectedOptions: string[];
    numericalValue: number | null;
    status: QuestionPaletteStatus;
    timeSpentSeconds: number;
  };
}

interface StartPayload {
  serverNow: string;
  organization: { name: string; logoUrl?: string };
  attempt: {
    _id: string;
    attemptNumber: number;
    serverDeadlineAt: string;
    browserSessionId: string;
    violationCount: number;
  };
  examination: {
    _id: string;
    title: string;
    violationPolicy: string;
    resultsPublished: boolean;
  };
  student: { fullName: string; rollNumber: string };
  questions: ExamQuestionItem[];
}

export default function StudentUniversalCbtPage() {
  const { examId } = useParams<{ examId: string }>();
  const router = useRouter();

  const [loading, setLoading] = React.useState(true);
  const [fatalError, setFatalError] = React.useState<string | null>(null);
  const [sessionData, setSessionData] = React.useState<StartPayload | null>(null);
  const [questions, setQuestions] = React.useState<ExamQuestionItem[]>([]);
  const [currentIdx, setCurrentIdx] = React.useState(0);

  const [secondsLeft, setSecondsLeft] = React.useState(0);
  const deadlineMsRef = React.useRef(0);
  const serverOffsetMsRef = React.useRef(0);

  const [isOnline, setIsOnline] = React.useState(true);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const enteredFullscreenRef = React.useRef(false);
  const [violationCount, setViolationCount] = React.useState(0);
  const [warningMessage, setWarningMessage] = React.useState<string | null>(null);
  const [saveIndicator, setSaveIndicator] = React.useState<"idle" | "saving" | "saved" | "offline">("idle");

  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [submittedState, setSubmittedState] = React.useState<{
    reason: string;
    resultsPublished: boolean;
    summary?: { totalScore?: number; maxScore?: number; percentage?: number };
  } | null>(null);

  const lastViolationAtRef = React.useRef(0);
  const questionEnterRef = React.useRef(Date.now());
  const submittedRef = React.useRef(false);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/student/examinations/${examId}/start`, { method: "POST" })
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setFatalError(json.error || "Unable to start examination.");
          setLoading(false);
          return;
        }
        const payload = json as StartPayload;
        setSessionData(payload);
        setQuestions(payload.questions);
        setViolationCount(payload.attempt.violationCount);
        serverOffsetMsRef.current = Date.parse(payload.serverNow) - Date.now();
        deadlineMsRef.current = Date.parse(payload.attempt.serverDeadlineAt);
        setSecondsLeft(
          Math.max(
            0,
            Math.floor(
              (deadlineMsRef.current - (Date.now() + serverOffsetMsRef.current)) / 1000
            )
          )
        );
        if (payload.questions[0]?.response.status === "NOT_VISITED") {
          setQuestions((prev) =>
            prev.map((q, i) =>
              i === 0
                ? { ...q, response: { ...q.response, status: "VISITED_UNANSWERED" } }
                : q
            )
          );
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setFatalError("Network error starting examination.");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [examId]);

  const submitFinal = React.useCallback(
    async (reasonLabel?: string) => {
      if (!sessionData || submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setConfirmOpen(false);
      try {
        const res = await fetch(
          `/api/student/attempts/${sessionData.attempt._id}/submit`,
          { method: "POST" }
        );
        const json = await res.json();
        setSubmittedState({
          reason: reasonLabel ?? "Submitted",
          resultsPublished: Boolean(json.resultsPublished),
          summary: json.summary,
        });
      } catch {
        submittedRef.current = false;
        setSubmitting(false);
      }
    },
    [sessionData]
  );

  React.useEffect(() => {
    if (!sessionData || submittedState) return;
    const t = setInterval(() => {
      const secs = Math.max(
        0,
        Math.floor(
          (deadlineMsRef.current - (Date.now() + serverOffsetMsRef.current)) / 1000
        )
      );
      setSecondsLeft(secs);
      if (secs <= 0 && !submittedRef.current) {
        submitFinal("Auto-submitted: examination deadline reached.");
      }
    }, 1000);
    return () => clearInterval(t);
  }, [sessionData, submittedState, submitFinal]);

  const persistResponse = React.useCallback(
    async (q: ExamQuestionItem) => {
      if (!sessionData || submittedRef.current) return;
      setSaveIndicator("saving");
      try {
        const res = await fetch(
          `/api/student/attempts/${sessionData.attempt._id}/response`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              questionId: q.questionId,
              selectedOptions: q.response.selectedOptions,
              numericalValue: q.response.numericalValue,
              status: q.response.status,
              timeSpentSeconds: q.response.timeSpentSeconds,
            }),
          }
        );
        if (res.status === 409) {
          const json = await res.json();
          submittedRef.current = true;
          setSubmittedState({
            reason: json.reason || "Attempt finalized on server.",
            resultsPublished: sessionData.examination.resultsPublished,
          });
          return;
        }
        setSaveIndicator(res.ok ? "saved" : "offline");
      } catch {
        setSaveIndicator("offline");
      }
    },
    [sessionData]
  );

  const sendEvent = React.useCallback(
    async (
      eventType:
        | "HEARTBEAT"
        | "TAB_SWITCH"
        | "WINDOW_BLUR"
        | "FULLSCREEN_EXIT"
        | "RELOAD_ATTEMPT"
        | "PAGE_CLOSE"
        | "CONNECTION_LOSS",
      details?: string
    ) => {
      if (!sessionData || submittedRef.current) return;
      if (eventType !== "HEARTBEAT" && eventType !== "CONNECTION_LOSS") {
        const now = Date.now();
        if (now - lastViolationAtRef.current < 1000) return;
        lastViolationAtRef.current = now;
      }

      try {
        const res = await fetch(
          `/api/student/attempts/${sessionData.attempt._id}/event`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            keepalive: eventType === "PAGE_CLOSE",
            body: JSON.stringify({
              eventType,
              browserSessionId: sessionData.attempt.browserSessionId,
              details,
            }),
          }
        );
        const json = await res.json();
        if (json.serverNow) {
          serverOffsetMsRef.current = Date.parse(json.serverNow) - Date.now();
        }
        if (typeof json.violationCount === "number") {
          setViolationCount(json.violationCount);
        }
        if (json.terminated || json.autoSubmitted) {
          submittedRef.current = true;
          setSubmittedState({
            reason:
              json.submissionReason ||
              "Auto-submitted due to strict anti-cheating violation policy.",
            resultsPublished: sessionData.examination.resultsPublished,
          });
          return;
        }
        if (eventType !== "HEARTBEAT" && eventType !== "CONNECTION_LOSS") {
          setWarningMessage(
            `Proctoring Violation (${eventType.replace(/_/g, " ")}) logged! Strike ${
              json.violationCount
            }${json.threshold ? ` of ${json.threshold}` : ""}.`
          );
        }
      } catch {
        // retry on next heartbeat
      }
    },
    [sessionData]
  );

  React.useEffect(() => {
    if (!sessionData || submittedState) return;
    const hb = setInterval(() => sendEvent("HEARTBEAT"), 15_000);
    return () => clearInterval(hb);
  }, [sessionData, submittedState, sendEvent]);

  React.useEffect(() => {
    if (!sessionData || submittedState) return;
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        sendEvent("TAB_SWITCH", "Document visibility became hidden");
      }
    };
    const onBlur = () => {
      if (document.visibilityState === "visible") {
        sendEvent("WINDOW_BLUR", "Browser window lost focus");
      }
    };
    const onFs = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (active) enteredFullscreenRef.current = true;
      else if (enteredFullscreenRef.current) {
        sendEvent("FULLSCREEN_EXIT", "Exited fullscreen mode");
      }
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!submittedRef.current) {
        sendEvent("PAGE_CLOSE", "Browser unload triggered");
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F5" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "r")) {
        e.preventDefault();
        sendEvent("RELOAD_ATTEMPT", "Reload shortcut pressed");
      }
    };
    const onOff = () => {
      setIsOnline(false);
      setSaveIndicator("offline");
      sendEvent("CONNECTION_LOSS", "Connection lost");
    };
    const onOn = () => {
      setIsOnline(true);
      sendEvent("HEARTBEAT", "Connection restored");
    };

    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFs);
    window.addEventListener("beforeunload", onUnload);
    window.addEventListener("keydown", onKey);
    window.addEventListener("offline", onOff);
    window.addEventListener("online", onOn);

    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFs);
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("offline", onOff);
      window.removeEventListener("online", onOn);
    };
  }, [sessionData, submittedState, sendEvent]);

  const navigateTo = (targetIdx: number) => {
    if (targetIdx < 0 || targetIdx >= questions.length) return;
    const elapsed = Math.max(
      0,
      Math.round((Date.now() - questionEnterRef.current) / 1000)
    );
    questionEnterRef.current = Date.now();
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i === currentIdx) {
          const nextQ = {
            ...q,
            response: {
              ...q.response,
              timeSpentSeconds: q.response.timeSpentSeconds + elapsed,
              status:
                q.response.status === "NOT_VISITED"
                  ? ("VISITED_UNANSWERED" as QuestionPaletteStatus)
                  : q.response.status,
            },
          };
          persistResponse(nextQ);
          return nextQ;
        }
        if (i === targetIdx && q.response.status === "NOT_VISITED") {
          const visitedQ = {
            ...q,
            response: {
              ...q.response,
              status: "VISITED_UNANSWERED" as QuestionPaletteStatus,
            },
          };
          persistResponse(visitedQ);
          return visitedQ;
        }
        return q;
      })
    );
    setCurrentIdx(targetIdx);
  };

  const currentQ = questions[currentIdx];
  const hasAnswer = (q: ExamQuestionItem) =>
    q.type === "NUMERICAL"
      ? q.response.numericalValue !== null && !Number.isNaN(q.response.numericalValue)
      : q.response.selectedOptions.length > 0;

  const updateSelection = (selectedOptions: string[], numericalValue: number | null) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== currentIdx) return q;
        const answered =
          q.type === "NUMERICAL"
            ? numericalValue !== null && !Number.isNaN(numericalValue)
            : selectedOptions.length > 0;
        const nextStatus: QuestionPaletteStatus =
          q.response.status === "MARKED_REVIEW" || q.response.status === "ANSWERED_MARKED"
            ? answered
              ? "ANSWERED_MARKED"
              : "MARKED_REVIEW"
            : answered
            ? "ANSWERED"
            : "VISITED_UNANSWERED";
        const nextQ = {
          ...q,
          response: { ...q.response, selectedOptions, numericalValue, status: nextStatus },
        };
        persistResponse(nextQ);
        return nextQ;
      })
    );
  };

  const subjectTabs = React.useMemo(() => {
    const map = new Map<string, { subjectName: string; firstIdx: number }>();
    questions.forEach((q, idx) => {
      if (!map.has(q.subjectId)) {
        map.set(q.subjectId, { subjectName: q.subjectName, firstIdx: idx });
      }
    });
    return Array.from(map.entries()).map(([id, v]) => ({ id, ...v }));
  }, [questions]);

  const counts = React.useMemo(() => {
    let notVisited = 0;
    let unanswered = 0;
    let answered = 0;
    let marked = 0;
    let answeredMarked = 0;
    for (const q of questions) {
      if (q.response.status === "NOT_VISITED") notVisited++;
      else if (q.response.status === "VISITED_UNANSWERED") unanswered++;
      else if (q.response.status === "ANSWERED") answered++;
      else if (q.response.status === "MARKED_REVIEW") marked++;
      else if (q.response.status === "ANSWERED_MARKED") answeredMarked++;
    }
    return { notVisited, unanswered, answered, marked, answeredMarked };
  }, [questions]);

  if (loading) {
    return (
      <main id="main-content" className="flex min-h-screen w-full items-center justify-center bg-bone-200 p-4">
        <p className="text-sm font-medium text-graphite-900">Starting examination session...</p>
      </main>
    );
  }

  if (fatalError) {
    return (
      <main id="main-content" className="flex min-h-screen w-full items-center justify-center bg-bone-200 p-4 sm:p-8">
        <div className="w-full max-w-lg rounded-2xl border border-bone-400 bg-bone-50 p-6 sm:p-8 shadow-xl space-y-4">
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
            <h1 className="font-bold">Examination Unavailable</h1>
            <p className="mt-1">{fatalError}</p>
          </div>
          <Button asChild>
            <Link href="/student">Back to Dashboard</Link>
          </Button>
        </div>
      </main>
    );
  }

  if (submittedState) {
    return (
      <main id="main-content" className="flex min-h-screen w-full items-center justify-center bg-bone-200 p-4 sm:p-8">
        <div className="w-full max-w-xl rounded-2xl border border-bone-400 bg-bone-50 p-7 shadow-xl space-y-4">
          <BrandLogo
            name={sessionData?.organization.name}
            logoUrl={sessionData?.organization.logoUrl}
          />
          <div className="flex items-center gap-2 text-[#FF8882]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            <h1 className="text-xl font-bold text-graphite-900">Examination Submitted</h1>
          </div>
          <p className="text-sm text-graphite-600">{submittedState.reason}</p>
          {submittedState.resultsPublished &&
          submittedState.summary &&
          typeof submittedState.summary.totalScore === "number" ? (
            <div className="rounded-xl bg-bone-200 border border-bone-400 p-4 text-sm text-graphite-900">
              Score:{" "}
              <strong>
                {submittedState.summary.totalScore} / {submittedState.summary.maxScore}
              </strong>{" "}
              ({submittedState.summary.percentage}%)
            </div>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Button variant="accent" onClick={() => router.push("/student")}>
              Student Dashboard
            </Button>
            {submittedState.resultsPublished && sessionData ? (
              <Button variant="outline" asChild>
                <Link href={`/student/results/${sessionData.attempt._id}`}>
                  View Scorecard
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen w-full flex flex-col bg-bone-300 select-none">
      <header className="sticky top-0 z-30 border-b border-graphite-800 bg-graphite-900 text-bone-200">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo
              name={sessionData?.organization.name}
              logoUrl={sessionData?.organization.logoUrl}
              dark
              compact
            />
            <div className="min-w-0">
              <h1 className="truncate text-sm sm:text-base font-bold text-bone-50">
                {sessionData?.examination.title}
              </h1>
              <p className="truncate text-xs text-graphite-300">
                {sessionData?.organization.name} &bull; {sessionData?.student.fullName} (
                {sessionData?.student.rollNumber})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                isOnline
                  ? "bg-graphite-800 text-[#FFC2B4] border border-graphite-700"
                  : "bg-graphite-800 text-bone-200 border border-graphite-600"
              }`}
            >
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {saveIndicator === "saving" ? "Saving" : saveIndicator === "offline" ? "Offline" : "Saved"}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-graphite-800 border border-graphite-600 px-2.5 py-1 text-xs font-semibold text-bone-200">
              <ShieldAlert className="h-3.5 w-3.5 text-[#FF8882]" aria-hidden="true" />
              Violations: {violationCount}
            </span>
            <button
              type="button"
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
              }
              className="rounded-lg border border-graphite-600 bg-graphite-800 px-2.5 py-1.5 text-xs text-bone-200 hover:bg-graphite-700"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            <div
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-sm font-bold ${
                secondsLeft <= 300
                  ? "bg-[#FFC2B4] text-graphite-950 ring-2 ring-[#FF8882]"
                  : "bg-[#FF8882] text-graphite-900"
              }`}
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>{formatDurationSeconds(secondsLeft)}</span>
            </div>
          </div>
        </div>
      </header>

      {warningMessage ? (
        <div
          role="alert"
          className="flex items-center justify-between bg-[#FF8882] px-4 py-2 text-xs sm:text-sm font-semibold text-graphite-900"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            {warningMessage}
          </span>
          <button
            type="button"
            onClick={() => setWarningMessage(null)}
            className="rounded border border-white/40 px-2 py-0.5 text-xs"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <main id="main-content" className="flex-1 grid lg:grid-cols-12">
        <section className="lg:col-span-9 flex flex-col bg-white border-r border-slate-200">
          <div className="border-b bg-slate-50 px-4 py-2 flex gap-2 overflow-x-auto">
            {subjectTabs.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => navigateTo(st.firstIdx)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                  currentQ?.subjectId === st.id
                    ? "bg-navy-900 text-white"
                    : "bg-white border text-slate-700"
                }`}
              >
                {st.subjectName}
              </button>
            ))}
          </div>

          {currentQ ? (
            <div className="flex-1 p-5 sm:p-7 space-y-5 overflow-y-auto">
              <div className="flex justify-between items-center border-b pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-navy-900">
                    Question {currentIdx + 1} of {questions.length}
                  </span>
                  <Badge variant="blue">{currentQ.subjectName}</Badge>
                </div>
                <span className="text-xs text-slate-600">
                  +{currentQ.positiveMarks} / -{currentQ.negativeMarks}
                </span>
              </div>

              <div className="select-text text-base text-slate-900">
                <MathRenderer content={currentQ.prompt} />
              </div>

              {currentQ.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={currentQ.imageUrl}
                  alt={`Diagram Q${currentIdx + 1}`}
                  className="max-h-72 rounded border p-2 object-contain"
                />
              ) : null}

              {currentQ.type === "NUMERICAL" ? (
                <div className="max-w-xs space-y-1.5">
                  <label htmlFor="cbt-num" className="text-sm font-medium">
                    Numerical Answer
                  </label>
                  <Input
                    id="cbt-num"
                    type="number"
                    step="any"
                    value={
                      currentQ.response.numericalValue !== null
                        ? String(currentQ.response.numericalValue)
                        : ""
                    }
                    onChange={(e) =>
                      updateSelection(
                        [],
                        e.target.value === "" ? null : Number(e.target.value)
                      )
                    }
                  />
                </div>
              ) : (
                <fieldset className="space-y-3">
                  <legend className="visually-hidden">Answer options</legend>
                  {currentQ.options.map((opt) => {
                    const checked = currentQ.response.selectedOptions.includes(opt.key);
                    return (
                      <label
                        key={opt.key}
                        className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
                          checked
                            ? "border-[#FF8882] bg-ignition-50"
                            : "border-bone-400 bg-white hover:bg-bone-200/60"
                        }`}
                      >
                        <input
                          type={currentQ.type === "SINGLE_MCQ" ? "radio" : "checkbox"}
                          name={`opt-${currentQ.questionId}`}
                          checked={checked}
                          onChange={() => {
                            if (currentQ.type === "SINGLE_MCQ") {
                              updateSelection([opt.key], null);
                            } else {
                              const prev = currentQ.response.selectedOptions;
                              updateSelection(
                                prev.includes(opt.key)
                                  ? prev.filter((k) => k !== opt.key)
                                  : [...prev, opt.key],
                                null
                              );
                            }
                          }}
                          className="mt-1 h-4 w-4 accent-navy-900"
                        />
                        <span className="font-bold text-navy-900">{opt.key}.</span>
                        <div className="flex-1 text-sm">
                          <MathRenderer content={opt.text} />
                        </div>
                      </label>
                    );
                  })}
                </fieldset>
              )}
            </div>
          ) : null}

          <div className="border-t bg-slate-50 px-4 py-3 flex flex-wrap justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={currentIdx === 0}
                onClick={() => navigateTo(currentIdx - 1)}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (!currentQ) return;
                  const cleared = {
                    ...currentQ,
                    response: {
                      ...currentQ.response,
                      selectedOptions: [],
                      numericalValue: null,
                      status: "VISITED_UNANSWERED" as QuestionPaletteStatus,
                    },
                  };
                  setQuestions((prev) =>
                    prev.map((q, i) => (i === currentIdx ? cleared : q))
                  );
                  persistResponse(cleared);
                }}
              >
                <Eraser className="h-4 w-4" aria-hidden="true" />
                Clear Response
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (!currentQ) return;
                  const nextStatus: QuestionPaletteStatus = hasAnswer(currentQ)
                    ? "ANSWERED_MARKED"
                    : "MARKED_REVIEW";
                  const updated = {
                    ...currentQ,
                    response: { ...currentQ.response, status: nextStatus },
                  };
                  setQuestions((prev) =>
                    prev.map((q, i) => (i === currentIdx ? updated : q))
                  );
                  persistResponse(updated);
                  if (currentIdx < questions.length - 1) navigateTo(currentIdx + 1);
                }}
                className="border-graphite-400 text-graphite-900 hover:bg-bone-300"
              >
                <Bookmark className="h-4 w-4" aria-hidden="true" />
                Mark for Review
              </Button>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  if (!currentQ) return;
                  const updated = {
                    ...currentQ,
                    response: {
                      ...currentQ.response,
                      status: (hasAnswer(currentQ)
                        ? "ANSWERED"
                        : "VISITED_UNANSWERED") as QuestionPaletteStatus,
                    },
                  };
                  setQuestions((prev) =>
                    prev.map((q, i) => (i === currentIdx ? updated : q))
                  );
                  persistResponse(updated);
                  if (currentIdx < questions.length - 1) navigateTo(currentIdx + 1);
                }}
              >
                Save &amp; Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                onClick={() => setConfirmOpen(true)}
                className="bg-[#FF8882] text-graphite-900 font-semibold hover:bg-[#E86F69]"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Submit
              </Button>
            </div>
          </div>
        </section>

        <aside className="lg:col-span-3 bg-bone-200 p-4 space-y-4">
          <div className="rounded-xl border border-bone-400 bg-bone-50 p-3.5 text-xs space-y-2">
            <div className="grid grid-cols-2 gap-1.5 text-graphite-900">
              <div className="flex items-center gap-1.5">
                <span className="h-3.5 w-3.5 rounded bg-bone-300 border border-bone-400 inline-block" />
                Not Visited ({counts.notVisited})
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3.5 w-3.5 rounded bg-graphite-700 inline-block" />
                Unanswered ({counts.unanswered})
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3.5 w-3.5 rounded bg-[#FF8882] inline-block" />
                Answered ({counts.answered})
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3.5 w-3.5 rounded bg-graphite-900 border border-[#FF8882] inline-block" />
                Marked ({counts.marked})
              </div>
              <div className="col-span-2 flex items-center gap-1.5">
                <span className="relative h-3.5 w-3.5 rounded bg-graphite-900 inline-block">
                  <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#FF8882]" />
                </span>
                Answered &amp; Marked ({counts.answeredMarked})
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-bone-400 bg-bone-50 p-3.5">
            <h2 className="mb-2.5 text-xs font-bold uppercase text-graphite-600">
              Question Palette
            </h2>
            <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const st = q.response.status;
                let cls = "bg-bone-300 border border-bone-400 text-graphite-900";
                if (st === "VISITED_UNANSWERED") cls = "bg-graphite-700 text-bone-200";
                else if (st === "ANSWERED") cls = "bg-[#FF8882] text-graphite-900 font-bold";
                else if (st === "MARKED_REVIEW" || st === "ANSWERED_MARKED") {
                  cls = "bg-graphite-900 text-[#FFC2B4] border border-[#FF8882]";
                }
                return (
                  <button
                    key={q.questionId}
                    type="button"
                    onClick={() => navigateTo(idx)}
                    className={`relative h-9 rounded-lg text-xs font-bold ${cls} ${
                      idx === currentIdx ? "ring-2 ring-graphite-900 ring-offset-2" : ""
                    }`}
                  >
                    {idx + 1}
                    {st === "ANSWERED_MARKED" ? (
                      <span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#FF8882] ring-2 ring-white" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Browser monitoring tracks tab switches, visibility changes, window blur, and
            fullscreen exits. Browser-based monitoring cannot guarantee OS-level device lockdown.
          </p>
        </aside>
      </main>

      <ModalDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm Submission"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4 text-xs">
          <p>
            Answered: <strong>{counts.answered + counts.answeredMarked}</strong> &bull;
            Unanswered: <strong>{counts.unanswered + counts.notVisited}</strong>
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Resume Exam
            </Button>
            <Button
              disabled={submitting}
              onClick={() => submitFinal("Submitted manually by student.")}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {submitting ? "Submitting..." : "Confirm Submit"}
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
