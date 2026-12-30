"use client";

import * as React from "react";
import Link from "next/link";
import {
  Users,
  BookOpen,
  Layers,
  CalendarClock,
  Activity,
  ShieldAlert,
  ArrowRight,
  RefreshCw,
  CreditCard,
  KeyRound,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTimeIST } from "@/lib/utils";

interface OrgOverviewPayload {
  organization: {
    name: string;
    orgCode: string;
    adminCode?: string;
    type: string;
    maxStudentCapacity: number;
  };
  subscription?: {
    isActive: boolean;
    effectiveStatus: string;
    paymentStatus: string;
    amountInr: number;
    planName: string;
    startDate?: string;
    expiryDate?: string;
    daysRemaining: number;
  };
  stats: {
    studentCount: number;
    maxStudentCapacity: number;
    remainingCapacity: number;
    subjectCount: number;
    classCount: number;
    batchCount: number;
    totalExaminations: number;
    upcomingExaminations: number;
    liveExaminations: number;
    completedExaminations: number;
    totalAttempts: number;
    activeAttempts: number;
    autoSubmittedCount: number;
  };
  recentExams: {
    _id: string;
    title: string;
    totalQuestions: number;
    durationMinutes: number;
    startTime: string;
    computedState: string;
  }[];
  recentViolations: {
    _id: string;
    eventType: string;
    actionTaken: string;
    eventTimestamp: string;
    studentUserId?: { fullName?: string };
    examinationId?: { title?: string };
  }[];
}

export default function OrgDashboardPage() {
  const [data, setData] = React.useState<OrgOverviewPayload | null>(null);
  const [mustChangePassword, setMustChangePassword] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, meRes] = await Promise.all([
        fetch("/api/org/overview", { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);
      if (ovRes.ok) setData(await ovRes.json());
      if (meRes.ok) {
        const me = await meRes.json();
        setMustChangePassword(Boolean(me.user?.mustChangePassword));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const s = data?.stats;
  const needsOnboarding = s && (s.subjectCount === 0 || s.classCount === 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            {data?.organization?.name ?? "Organization Dashboard"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {data?.organization?.orgCode} &bull; Capacity:{" "}
            <strong>
              {s?.studentCount ?? 0} / {s?.maxStudentCapacity ?? 0}
            </strong>{" "}
            students ({s?.remainingCapacity ?? 0} remaining)
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {mustChangePassword ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-900">
            <KeyRound className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              <strong>Security Reminder:</strong> You are signed in with a temporary initial
              password. Update your Admin password from Settings.
            </span>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/org/settings">Change Password</Link>
          </Button>
        </div>
      ) : null}

      {data?.subscription && !data.subscription.isActive ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-red-900">
            <strong>Subscription Expired ({data.subscription.effectiveStatus}):</strong>{" "}
            Examination creation, question uploads, and student enrollment are paused until you
            renew your plan (from ₹1,000/month). Existing student and exam records are safely preserved.
          </div>
          <Button asChild size="sm">
            <Link href="/org/settings">
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              Renew Subscription
            </Link>
          </Button>
        </div>
      ) : null}

      {needsOnboarding ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-blue-900">
            <strong>Complete Teaching Setup:</strong> Configure your organization&apos;s
            subjects, classes, and batches before adding students or creating examinations.
          </div>
          <Button asChild size="sm" variant="accent">
            <Link href="/org/structure">
              Configure Subjects &amp; Classes
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Enrolled Students</p>
              <p className="mt-1 text-2xl font-bold text-navy-900">
                {s?.studentCount ?? 0} / {s?.maxStudentCapacity ?? 0}
              </p>
            </div>
            <Users className="h-6 w-6 text-blue-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Subjects &amp; Classes</p>
              <p className="mt-1 text-2xl font-bold text-navy-900">
                {s?.subjectCount ?? 0} Subj / {s?.classCount ?? 0} Cls
              </p>
            </div>
            <BookOpen className="h-6 w-6 text-indigo-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Live / Scheduled Exams</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {s?.liveExaminations ?? 0} Live / {s?.upcomingExaminations ?? 0} Upcoming
              </p>
            </div>
            <CalendarClock className="h-6 w-6 text-emerald-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Auto-Submitted Violations</p>
              <p className="mt-1 text-2xl font-bold text-red-600">
                {s?.autoSubmittedCount ?? 0}
              </p>
            </div>
            <ShieldAlert className="h-6 w-6 text-red-600" aria-hidden="true" />
          </CardContent>
        </Card>
      </div>

      {/* Subscription Status Bar */}
      {data?.subscription ? (
        <Card className="border-slate-200">
          <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
                <CreditCard className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-navy-900">
                    Monthly Subscription (₹{data.subscription.amountInr}/month)
                  </p>
                  <Badge variant={data.subscription.isActive ? "success" : "danger"}>
                    {data.subscription.effectiveStatus}
                  </Badge>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  {data.subscription.startDate
                    ? `Started: ${formatDateTimeIST(data.subscription.startDate)}`
                    : "Active plan"}{" "}
                  &bull;{" "}
                  {data.subscription.expiryDate
                    ? `Expires: ${formatDateTimeIST(data.subscription.expiryDate)} (${data.subscription.daysRemaining}d left)`
                    : "30-day billing cycle"}
                </p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/org/settings">Manage Subscription</Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Organization Examinations
            </CardTitle>
            <Link href="/org/examinations" className="text-xs font-semibold text-blue-600 hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {!data?.recentExams.length ? (
              <p className="text-sm text-slate-500">No examinations created yet.</p>
            ) : (
              data.recentExams.map((ex) => (
                <Link
                  key={ex._id}
                  href={`/org/examinations/${ex._id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-semibold text-navy-900">{ex.title}</p>
                    <p className="text-xs text-slate-500">
                      {ex.totalQuestions} Qs &bull; {ex.durationMinutes} mins &bull;{" "}
                      {formatDateTimeIST(ex.startTime)}
                    </p>
                  </div>
                  <Badge variant={ex.computedState === "LIVE" ? "success" : "blue"}>
                    {ex.computedState}
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Proctoring Notifications
            </CardTitle>
            <Link href="/org/monitoring" className="text-xs font-semibold text-blue-600 hover:underline">
              Live Monitor
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {!data?.recentViolations.length ? (
              <p className="text-sm text-slate-500">No violation notifications.</p>
            ) : (
              data.recentViolations.map((v) => (
                <div
                  key={v._id}
                  className="rounded-lg border border-amber-200 bg-amber-50/40 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-navy-900">
                      {v.studentUserId?.fullName ?? "Student"}
                    </span>
                    <Badge
                      variant={
                        v.actionTaken === "AUTO_SUBMITTED" ? "danger" : "warning"
                      }
                    >
                      {v.eventType.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <p className="mt-1 text-slate-600 truncate">
                    {v.examinationId?.title ?? "Examination"} &bull; {v.actionTaken}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
