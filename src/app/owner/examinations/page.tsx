"use client";

import * as React from "react";
import { ClipboardList } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTimeIST } from "@/lib/utils";

interface OwnerExamRow {
  _id: string;
  title: string;
  templateType: string;
  windowState: string;
  startTime: string;
  durationMinutes: number;
  totalQuestions: number;
  attemptCount: number;
  violationCount: number;
  organizationId?: { name?: string; orgCode?: string };
}

export default function OwnerExaminationsPage() {
  const [exams, setExams] = React.useState<OwnerExamRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/owner/examinations", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setExams(j.examinations ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
          <ClipboardList className="h-6 w-6 text-blue-600" aria-hidden="true" />
          Platform Examination Overview
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Platform-wide examination schedules, attempts, and proctoring violation counts across all organizations.
        </p>
      </div>

      <Card>
        <div tabIndex={0} role="region" aria-label="Platform examinations table" className="table-region">
          <table className="text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Examination</th>
                <th scope="col" className="px-4 py-3">Organization</th>
                <th scope="col" className="px-4 py-3">Schedule</th>
                <th scope="col" className="px-4 py-3">State</th>
                <th scope="col" className="px-4 py-3">Attempts</th>
                <th scope="col" className="px-4 py-3">Violations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading platform examinations...
                  </td>
                </tr>
              ) : exams.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No examinations created yet.
                  </td>
                </tr>
              ) : (
                exams.map((ex) => (
                  <tr key={ex._id}>
                    <td className="px-4 py-3 font-semibold text-navy-900">
                      {ex.title}
                      <div className="text-xs font-normal text-slate-500">
                        {ex.totalQuestions} Qs &bull; {ex.durationMinutes} mins
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="blue">{ex.organizationId?.name ?? "—"}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateTimeIST(ex.startTime)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={ex.windowState === "LIVE_OPEN" ? "success" : "neutral"}>
                        {ex.windowState.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-semibold">{ex.attemptCount}</td>
                    <td className="px-4 py-3">
                      <Badge variant={ex.violationCount > 0 ? "warning" : "success"}>
                        {ex.violationCount}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
