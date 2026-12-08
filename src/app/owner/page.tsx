"use client";

import * as React from "react";
import Link from "next/link";
import {
  Building2,
  UserCheck,
  Layers,
  Users,
  CheckCircle2,
  ShieldAlert,
  ClipboardList,
  Activity,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTimeIST } from "@/lib/utils";

interface OwnerOverviewPayload {
  stats: {
    totalOrganizations: number;
    totalCoachingCentres: number;
    totalPrivateTutors: number;
    totalStudents: number;
    activeOrganizations: number;
    suspendedOrganizations: number;
    pendingOrganizations: number;
    totalExaminations: number;
    liveExaminations: number;
    completedExaminations: number;
    totalAttempts: number;
  };
  recentLogs: {
    _id: string;
    actorRole: string;
    action: string;
    details?: string;
    createdAt: string;
    organizationId?: { name?: string; orgCode?: string };
    actorUserId?: { fullName?: string; username?: string };
  }[];
}

export default function OwnerOverviewPage() {
  const [data, setData] = React.useState<OwnerOverviewPayload | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/owner/overview", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const s = data?.stats;
  const statCards = [
    { label: "Total Organizations", value: s?.totalOrganizations ?? 0, icon: Layers, tone: "bg-[#194350] text-[#FFC2B4]" },
    { label: "Coaching Centres", value: s?.totalCoachingCentres ?? 0, icon: Building2, tone: "bg-[#FFC2B4] text-[#194350]" },
    { label: "Private Tutors", value: s?.totalPrivateTutors ?? 0, icon: UserCheck, tone: "bg-[#9DBEB8] text-[#194350]" },
    { label: "Total Students", value: s?.totalStudents ?? 0, icon: Users, tone: "bg-[#FF8882] text-[#194350]" },
    { label: "Active Organizations", value: s?.activeOrganizations ?? 0, icon: CheckCircle2, tone: "bg-[#FFC2B4] text-[#194350]" },
    { label: "Suspended Organizations", value: s?.suspendedOrganizations ?? 0, icon: ShieldAlert, tone: "bg-graphite-800 text-[#FFC2B4]" },
    { label: "Total Examinations", value: s?.totalExaminations ?? 0, icon: ClipboardList, tone: "bg-[#9DBEB8] text-[#194350]" },
    { label: "Live Examinations", value: s?.liveExaminations ?? 0, icon: Activity, tone: "bg-[#FF8882] text-[#194350]" },
    { label: "Completed Examinations", value: s?.completedExaminations ?? 0, icon: CheckCircle2, tone: "bg-[#194350] text-[#9DBEB8]" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Platform Overview</h1>
          <p className="mt-1 text-sm text-slate-600">
            Central SaaS telemetry — directly assign Coaching Centres or Private Tutors, or approve registrations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm">
            <Link href="/owner/organizations?create=COACHING_CENTRE">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              Assign Coaching Centre
            </Link>
          </Button>
          <Button asChild variant="accent" size="sm">
            <Link href="/owner/organizations?create=PRIVATE_TUTOR">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              Assign Private Tutor
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      <section aria-label="Platform statistics">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {statCards.map((c) => {
            const Icon = c.icon;
            return (
              <Card key={c.label}>
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{c.label}</p>
                    <p className="mt-1 text-2xl font-bold text-navy-900">
                      {loading ? "—" : c.value}
                    </p>
                  </div>
                  <div className={`rounded-xl p-2.5 ${c.tone}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Platform-Wide Activity Feed</CardTitle>
            <Link href="/owner/audit-logs" className="text-xs font-semibold text-blue-600 hover:underline">
              Full Audit Log
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {loading ? (
              <p className="text-sm text-slate-500">Loading activity...</p>
            ) : !data?.recentLogs.length ? (
              <p className="text-sm text-slate-500">No platform activity recorded yet.</p>
            ) : (
              data.recentLogs.map((log) => (
                <div
                  key={log._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Badge variant="default">{log.action}</Badge>
                      {log.organizationId ? (
                        <Badge variant="blue">{log.organizationId.name}</Badge>
                      ) : null}
                    </div>
                    <p className="text-slate-600">{log.details ?? "—"}</p>
                  </div>
                  <span className="text-slate-400">{formatDateTimeIST(log.createdAt)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Governance Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Button asChild className="w-full justify-start">
              <Link href="/owner/organizations?create=COACHING_CENTRE">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                Onboard Coaching Centre
              </Link>
            </Button>
            <Button asChild variant="accent" className="w-full justify-start">
              <Link href="/owner/organizations?create=PRIVATE_TUTOR">
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                Onboard Private Tutor
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link href="/owner/payments">Manage Capacity &amp; Payments</Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link href="/owner/settings">Customize Platform Branding</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
