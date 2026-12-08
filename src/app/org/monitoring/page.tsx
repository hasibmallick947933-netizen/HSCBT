"use client";

import * as React from "react";
import { Activity, BellRing, RefreshCw, ShieldAlert, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { formatDateTimeIST, formatDurationSeconds } from "@/lib/utils";

interface OrgMonitorRow {
  _id: string;
  studentName: string;
  rollNumber: string;
  className: string;
  batches: string;
  examinationName: string;
  attemptNumber: number;
  attemptStatus: string;
  startedAt: string;
  timeRemainingSeconds: number;
  questionsAnswered: number;
  totalQuestions: number;
  tabSwitches: number;
  focusLosses: number;
  fullscreenExits: number;
  violationCount: number;
  connectionStatus: string;
  submissionReason?: string;
}

interface ViolationAlert {
  _id: string;
  eventType: string;
  actionTaken: string;
  eventTimestamp: string;
  studentUserId?: { fullName?: string };
  examinationId?: { title?: string };
}

export default function OrgLiveMonitoringPage() {
  const [rows, setRows] = React.useState<OrgMonitorRow[]>([]);
  const [notifications, setNotifications] = React.useState<ViolationAlert[]>([]);
  const [exams, setExams] = React.useState<{ _id: string; title: string }[]>([]);
  const [examFilter, setExamFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [autoPoll, setAutoPoll] = React.useState(true);

  const [selected, setSelected] = React.useState<OrgMonitorRow | null>(null);
  const [violations, setViolations] = React.useState<
    {
      _id: string;
      eventType: string;
      classification: string;
      violationNumber: number;
      actionTaken: string;
      eventTimestamp: string;
      submissionReason?: string;
      sessionId: string;
    }[]
  >([]);

  React.useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const ex = sp.get("examId");
    if (ex) setExamFilter(ex);
  }, []);

  const load = React.useCallback(async () => {
    const p = new URLSearchParams();
    if (examFilter) p.set("examId", examFilter);
    if (statusFilter) p.set("statusFilter", statusFilter);

    const [mRes, eRes] = await Promise.all([
      fetch(`/api/org/monitoring?${p.toString()}`, { cache: "no-store" }),
      fetch("/api/org/examinations", { cache: "no-store" }),
    ]);
    const mJ = await mRes.json();
    const eJ = await eRes.json();
    setRows(mJ.rows ?? []);
    setNotifications(mJ.notifications ?? []);
    setExams(eJ.examinations ?? []);
  }, [examFilter, statusFilter]);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    if (!autoPoll) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [autoPoll, load]);

  const openProfile = async (row: OrgMonitorRow) => {
    setSelected(row);
    const res = await fetch("/api/org/monitoring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attemptId: row._id }),
    });
    const json = await res.json();
    setViolations(json.violations ?? []);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
            <Activity className="h-6 w-6 text-blue-600" aria-hidden="true" />
            Organization Live Monitoring
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time telemetry, tab-switch notifications, and violation logs for your organization&apos;s students.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={autoPoll}
              onChange={(e) => setAutoPoll(e.target.checked)}
            />
            Auto-refresh (5s)
          </label>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {notifications.length > 0 ? (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader className="py-3">
            <CardTitle className="flex items-center gap-2 text-sm text-amber-900">
              <BellRing className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Latest Violation &amp; Auto-Submission Notifications ({notifications.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-3 flex flex-wrap gap-2">
            {notifications.slice(0, 6).map((n) => (
              <div
                key={n._id}
                className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs"
              >
                <strong>{n.studentUserId?.fullName ?? "Student"}</strong> &bull;{" "}
                <span className="text-red-700 font-semibold">
                  {n.eventType.replace(/_/g, " ")}
                </span>{" "}
                ({n.actionTaken})
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-2">
          <Select value={examFilter} onChange={(e) => setExamFilter(e.target.value)}>
            <option value="">All Examinations</option>
            {exams.map((e) => (
              <option key={e._id} value={e._id}>
                {e.title}
              </option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Students</option>
            <option value="ACTIVE">Currently Active</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="VIOLATIONS">Violations Detected</option>
            <option value="INTERRUPTED">Interrupted / Terminated</option>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <div tabIndex={0} role="region" aria-label="Live monitoring table" className="table-region">
          <table className="text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th scope="col" className="px-3 py-3">Student</th>
                <th scope="col" className="px-3 py-3">Class / Batch</th>
                <th scope="col" className="px-3 py-3">Examination</th>
                <th scope="col" className="px-3 py-3">Status</th>
                <th scope="col" className="px-3 py-3">Remaining</th>
                <th scope="col" className="px-3 py-3">Answered</th>
                <th scope="col" className="px-3 py-3">Tab</th>
                <th scope="col" className="px-3 py-3">Blur</th>
                <th scope="col" className="px-3 py-3">FS Exit</th>
                <th scope="col" className="px-3 py-3">Conn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                    No student attempts match the current filter.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr
                    key={r._id}
                    onClick={() => openProfile(r)}
                    className="hover:bg-blue-50/40 cursor-pointer"
                  >
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-navy-900">{r.studentName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{r.rollNumber}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant="blue">{r.className}</Badge>
                      {r.batches ? (
                        <div className="text-[11px] text-slate-500">{r.batches}</div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5">{r.examinationName}</td>
                    <td className="px-3 py-2.5">
                      <Badge
                        variant={
                          r.attemptStatus === "IN_PROGRESS"
                            ? "warning"
                            : r.attemptStatus === "TERMINATED_VIOLATION"
                            ? "danger"
                            : "success"
                        }
                      >
                        {r.attemptStatus.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold">
                      {r.attemptStatus === "IN_PROGRESS"
                        ? formatDurationSeconds(r.timeRemainingSeconds)
                        : "00:00:00"}
                    </td>
                    <td className="px-3 py-2.5">
                      {r.questionsAnswered} / {r.totalQuestions}
                    </td>
                    <td className="px-3 py-2.5 font-semibold">{r.tabSwitches}</td>
                    <td className="px-3 py-2.5">{r.focusLosses}</td>
                    <td className="px-3 py-2.5">{r.fullscreenExits}</td>
                    <td className="px-3 py-2.5">
                      {r.connectionStatus === "ONLINE" ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                          Online
                        </span>
                      ) : r.connectionStatus === "OFFLINE" ? (
                        <span className="inline-flex items-center gap-1 text-red-600">
                          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                          Offline
                        </span>
                      ) : (
                        <span className="text-slate-400">Ended</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ModalDialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Activity History — ${selected?.studentName ?? ""}`}
        description={selected ? `${selected.rollNumber} • ${selected.examinationName}` : undefined}
        maxWidthClass="max-w-3xl"
      >
        {selected ? (
          <div className="space-y-4 text-xs">
            {selected.submissionReason ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <strong>Submission Reason:</strong> {selected.submissionReason}
              </div>
            ) : null}
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-navy-900">
              <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Violation Log ({violations.length})
            </h2>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {violations.length === 0 ? (
                <p className="text-slate-500">No violations recorded.</p>
              ) : (
                violations.map((v) => (
                  <div key={v._id} className="rounded-lg border p-3 space-y-1">
                    <div className="flex justify-between">
                      <div className="flex gap-2 items-center">
                        <Badge variant={v.actionTaken === "AUTO_SUBMITTED" ? "danger" : "warning"}>
                          {v.eventType.replace(/_/g, " ")}
                        </Badge>
                        <Badge variant="neutral">{v.classification}</Badge>
                        <span>Violation #{v.violationNumber}</span>
                      </div>
                      <span className="text-slate-500">{formatDateTimeIST(v.eventTimestamp)}</span>
                    </div>
                    <p className="text-slate-600">
                      Action: <strong>{v.actionTaken}</strong>{" "}
                      {v.submissionReason ? `• ${v.submissionReason}` : ""}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
