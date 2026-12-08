"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Eye, Activity, BarChart3, Globe, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTimeIST } from "@/lib/utils";

interface OrgExamRow {
  _id: string;
  title: string;
  templateType: string;
  totalQuestions: number;
  durationMinutes: number;
  startTime: string;
  endTime: string;
  windowState: string;
  attemptCount: number;
  resultsPublished: boolean;
  violationPolicy: string;
}

export default function OrgExaminationsPage() {
  const [exams, setExams] = React.useState<OrgExamRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/org/examinations", { cache: "no-store" });
      const json = await res.json();
      setExams(json.examinations ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const toggleResults = async (ex: OrgExamRow) => {
    await fetch(`/api/org/examinations/${ex._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resultsPublished: !ex.resultsPublished }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Examination Schedule</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage scheduled examinations, strict anti-cheating policies, and result visibility.
          </p>
        </div>
        <Button asChild>
          <Link href="/org/examinations/create">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Examination
          </Link>
        </Button>
      </div>

      <Card>
        <div tabIndex={0} role="region" aria-label="Organization examinations table" className="table-region">
          <table className="text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Examination</th>
                <th scope="col" className="px-4 py-3">Qs / Duration</th>
                <th scope="col" className="px-4 py-3">Window</th>
                <th scope="col" className="px-4 py-3">Policy</th>
                <th scope="col" className="px-4 py-3">State</th>
                <th scope="col" className="px-4 py-3">Results</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading examinations...
                  </td>
                </tr>
              ) : exams.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No examinations created yet.
                  </td>
                </tr>
              ) : (
                exams.map((ex) => (
                  <tr key={ex._id}>
                    <td className="px-4 py-3 font-semibold text-navy-900">
                      <Link href={`/org/examinations/${ex._id}`} className="hover:underline">
                        {ex.title}
                      </Link>
                      <div className="text-xs font-normal text-slate-500">
                        {ex.attemptCount} attempt(s)
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {ex.totalQuestions} Qs &bull; {ex.durationMinutes}m
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateTimeIST(ex.startTime)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="warning">{ex.violationPolicy}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={ex.windowState === "LIVE_OPEN" ? "success" : "blue"}>
                        {ex.windowState.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Button variant="outline" size="sm" onClick={() => toggleResults(ex)}>
                        {ex.resultsPublished ? (
                          <>
                            <Globe className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            Published
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                            Hidden
                          </>
                        )}
                      </Button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/org/examinations/${ex._id}`}>
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        </Button>
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/org/monitoring?examId=${ex._id}`}>
                            <Activity className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        </Button>
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/org/results?examId=${ex._id}`}>
                            <BarChart3 className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        </Button>
                      </div>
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
