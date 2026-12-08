"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogOut,
  Play,
  CalendarClock,
  Award,
  Clock,
  CheckCircle2,
  RotateCcw,
  AlertCircle,
  KeyRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { formatDateTimeIST } from "@/lib/utils";

interface StudentDashPayload {
  organization: { name: string; type: string; logoUrl?: string };
  student: {
    fullName: string;
    rollNumber: string;
    mustChangePassword?: boolean;
    classItem?: { name?: string };
    batches?: { _id: string; name: string; code: string }[];
    subjects?: { _id: string; name: string }[];
  };
  examinations: {
    _id: string;
    title: string;
    subjects: string[];
    totalQuestions: number;
    durationMinutes: number;
    startTime: string;
    endTime: string;
    maxAttempts: number;
    resultsPublished: boolean;
    violationPolicy: string;
    windowState: string;
    windowReason?: string;
    canResume: boolean;
    canStartNew: boolean;
    attemptsUsed: number;
    attempts: {
      _id: string;
      attemptNumber: number;
      status: string;
      startedAt: string;
      submissionReason?: string;
      violationCount: number;
      result: {
        totalScore: number;
        maxScore: number;
        percentage: number;
        accuracy: number;
      } | null;
    }[];
  }[];
}

export default function StudentDashboardPage() {
  const router = useRouter();
  const [data, setData] = React.useState<StudentDashPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [pwOpen, setPwOpen] = React.useState(false);
  const [currPw, setCurrPw] = React.useState("");
  const [newPw, setNewPw] = React.useState("");
  const [pwMsg, setPwMsg] = React.useState<string | null>(null);
  const [pwErr, setPwErr] = React.useState<string | null>(null);

  const loadDashboard = React.useCallback(() => {
    fetch("/api/student/examinations", { cache: "no-store" })
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr(null);
    setPwMsg(null);
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: currPw, newPassword: newPw }),
    });
    const json = await res.json();
    if (!res.ok) {
      setPwErr(json.error || "Unable to update password.");
      return;
    }
    setPwMsg("Your password has been updated.");
    setCurrPw("");
    setNewPw("");
    setPwOpen(false);
    loadDashboard();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const liveExams =
    data?.examinations.filter((e) => e.windowState === "LIVE_OPEN") ?? [];
  const upcomingExams =
    data?.examinations.filter((e) => e.windowState === "UPCOMING") ?? [];
  const allAttempts =
    data?.examinations.flatMap((ex) =>
      ex.attempts.map((a) => ({
        ...a,
        examTitle: ex.title,
        resultsPublished: ex.resultsPublished,
      }))
    ) ?? [];

  return (
    <div className="min-h-screen w-full bg-bone-200 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-graphite-800 bg-graphite-900 text-bone-200">
        <div className="flex w-full items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <BrandLogo
            name={data?.organization?.name ?? "Student Portal"}
            subtitle={
              data?.organization?.type === "PRIVATE_TUTOR"
                ? "Private Tutor Classroom"
                : "Coaching Centre Portal"
            }
            logoUrl={data?.organization?.logoUrl}
            dark
          />
          <div className="flex items-center gap-3">
            {data?.student ? (
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-bone-50">
                  {data.student.fullName}
                </p>
                <p className="text-xs text-[#FFC2B4]">
                  {data.student.rollNumber} &bull; {data.student.classItem?.name ?? "—"}
                </p>
              </div>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPwOpen(true)}
              className="border-graphite-700 bg-graphite-800 text-bone-200 hover:bg-graphite-700"
            >
              <KeyRound className="h-4 w-4 text-[#FF8882]" aria-hidden="true" />
              <span className="hidden sm:inline">Password</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="border-graphite-700 bg-graphite-800 text-bone-200 hover:bg-graphite-700"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1 w-full space-y-7 px-4 py-6 sm:px-6 lg:px-8">
        {pwMsg ? (
          <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {pwMsg}
          </div>
        ) : null}

        {data?.student?.mustChangePassword ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-amber-900">
              <KeyRound className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                <strong>Security Reminder:</strong> You signed in with a temporary initial password.
                Please set your own password now.
              </span>
            </div>
            <Button size="sm" onClick={() => setPwOpen(true)}>
              Change Password
            </Button>
          </div>
        ) : null}

        <section className="rounded-2xl bg-gradient-to-r from-navy-950 via-navy-900 to-navy-800 p-6 text-white shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
            {data?.organization?.name ?? "Organization"} &bull; Student Portal
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold">
            Welcome, {data?.student?.fullName ?? "Student"}
          </h1>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white/10 px-3 py-1 font-mono">
              Roll: {data?.student?.rollNumber ?? "—"}
            </span>
            {data?.student?.classItem?.name ? (
              <span className="rounded-full bg-white/10 px-3 py-1">
                Class: {data.student.classItem.name}
              </span>
            ) : null}
            {data?.student?.batches?.map((b) => (
              <span key={b._id} className="rounded-full bg-blue-500/30 px-3 py-1">
                Batch: {b.name}
              </span>
            ))}
            {data?.student?.subjects?.map((s) => (
              <span key={s._id} className="rounded-full bg-emerald-500/20 px-3 py-1">
                {s.name}
              </span>
            ))}
          </div>
        </section>

        {loading ? (
          <p className="text-sm text-slate-500">Loading your assigned examinations...</p>
        ) : (
          <>
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
                <Play className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                Live Examinations ({liveExams.length})
              </h2>
              {liveExams.length === 0 ? (
                <Card>
                  <CardContent className="py-8 text-center text-sm text-slate-500">
                    No live examinations available right now.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {liveExams.map((ex) => (
                    <Card key={ex._id} className="border-emerald-200">
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <Badge variant="success">LIVE NOW</Badge>
                          <Badge variant="warning">{ex.violationPolicy}</Badge>
                        </div>
                        <CardTitle className="mt-2">{ex.title}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3 text-xs text-slate-600">
                        <p>
                          Subjects: <strong>{ex.subjects.join(", ")}</strong> &bull;{" "}
                          {ex.totalQuestions} Qs &bull; {ex.durationMinutes} mins
                        </p>
                        <p>
                          Attempts used: {ex.attemptsUsed} /{" "}
                          {ex.maxAttempts === 0 ? "Unlimited" : ex.maxAttempts}
                        </p>
                        {ex.canResume ? (
                          <Button asChild className="w-full bg-amber-600 hover:bg-amber-700">
                            <Link href={`/exam/${ex._id}`}>
                              <RotateCcw className="h-4 w-4" aria-hidden="true" />
                              Resume Examination
                            </Link>
                          </Button>
                        ) : ex.canStartNew ? (
                          <Button asChild className="w-full bg-emerald-600 hover:bg-emerald-700">
                            <Link href={`/exam/${ex._id}`}>
                              <Play className="h-4 w-4" aria-hidden="true" />
                              Start Examination
                            </Link>
                          </Button>
                        ) : (
                          <div className="flex items-center gap-2 rounded bg-slate-100 p-2 text-slate-600">
                            <AlertCircle className="h-4 w-4" aria-hidden="true" />
                            <span>{ex.windowReason || "Maximum attempts reached."}</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
                <CalendarClock className="h-5 w-5 text-blue-600" aria-hidden="true" />
                Upcoming Examinations ({upcomingExams.length})
              </h2>
              {upcomingExams.length === 0 ? (
                <Card>
                  <CardContent className="py-6 text-center text-sm text-slate-500">
                    No upcoming examinations scheduled.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {upcomingExams.map((ex) => (
                    <Card key={ex._id}>
                      <CardContent className="p-4 space-y-1.5">
                        <Badge variant="blue">UPCOMING</Badge>
                        <h3 className="font-semibold text-navy-900">{ex.title}</h3>
                        <p className="text-xs text-slate-600">
                          Opens at: <strong>{formatDateTimeIST(ex.startTime)}</strong> &bull;{" "}
                          {ex.durationMinutes} mins
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
                <Award className="h-5 w-5 text-navy-800" aria-hidden="true" />
                Attempt History &amp; Results
              </h2>
              <Card>
                <div tabIndex={0} role="region" aria-label="Attempt history" className="table-region">
                  <table className="text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-3">Examination</th>
                        <th scope="col" className="px-4 py-3">Attempt</th>
                        <th scope="col" className="px-4 py-3">Status</th>
                        <th scope="col" className="px-4 py-3">Score</th>
                        <th scope="col" className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {allAttempts.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                            No attempts yet.
                          </td>
                        </tr>
                      ) : (
                        allAttempts.map((a) => (
                          <tr key={a._id}>
                            <td className="px-4 py-3">
                              <div className="font-medium text-navy-900">{a.examTitle}</div>
                              <div className="text-xs text-slate-500">
                                <Clock className="inline h-3 w-3 mr-1" aria-hidden="true" />
                                {formatDateTimeIST(a.startedAt)}
                              </div>
                            </td>
                            <td className="px-4 py-3">#{a.attemptNumber}</td>
                            <td className="px-4 py-3">
                              <Badge
                                variant={
                                  a.status === "SUBMITTED"
                                    ? "success"
                                    : a.status === "TERMINATED_VIOLATION"
                                    ? "danger"
                                    : "warning"
                                }
                              >
                                {a.status.replace(/_/g, " ")}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 font-semibold">
                              {a.resultsPublished && a.result
                                ? `${a.result.totalScore} / ${a.result.maxScore}`
                                : "Pending"}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {a.resultsPublished && a.result ? (
                                <Button variant="outline" size="sm" asChild>
                                  <Link href={`/student/results/${a._id}`}>
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    Scorecard
                                  </Link>
                                </Button>
                              ) : (
                                <span className="text-xs text-slate-400">Hidden</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </section>
          </>
        )}
      </main>

      <ModalDialog
        open={pwOpen}
        onClose={() => setPwOpen(false)}
        title="Change Student Password"
        description={`Permanent Student ID: ${data?.student?.rollNumber ?? ""}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          {pwErr ? (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
              {pwErr}
            </div>
          ) : null}
          <div className="space-y-1.5">
            <label htmlFor="st-curr-pw" className="text-sm font-medium text-slate-800">
              Current / Initial Password *
            </label>
            <Input
              id="st-curr-pw"
              type="password"
              required
              value={currPw}
              onChange={(e) => setCurrPw(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="st-new-pw" className="text-sm font-medium text-slate-800">
              New Password (min 6 chars) *
            </label>
            <Input
              id="st-new-pw"
              type="password"
              required
              minLength={6}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPwOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Update Password</Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
