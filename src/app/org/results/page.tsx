"use client";

import * as React from "react";
import { BarChart3, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";

interface OrgResultsPayload {
  examinations: { _id: string; title: string }[];
  classes: { _id: string; name: string }[];
  batches: { _id: string; name: string; code: string }[];
  summary: {
    totalEvaluated: number;
    averageScore: number;
    highestScore: number;
    lowestScore: number;
    averageAccuracy: number;
  };
  subjectPerformance: {
    subjectName: string;
    avgScore: number;
    avgMaxScore: number;
    avgAccuracy: number;
  }[];
  classPerformance: {
    className: string;
    avgScore: number;
    avgAccuracy: number;
    attempts: number;
  }[];
  batchPerformance: {
    batchName: string;
    avgScore: number;
    avgAccuracy: number;
    attempts: number;
  }[];
  results: {
    _id: string;
    studentName: string;
    rollNumber: string;
    className: string;
    batches: string;
    examinationTitle: string;
    attemptNumber: number;
    totalScore: number;
    maxScore: number;
    percentage: number;
    accuracy: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
  }[];
}

export default function OrgResultsPage() {
  const [data, setData] = React.useState<OrgResultsPayload | null>(null);
  const [examId, setExamId] = React.useState("");
  const [classId, setClassId] = React.useState("");
  const [batchId, setBatchId] = React.useState("");

  React.useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const ex = sp.get("examId");
    if (ex) setExamId(ex);
  }, []);

  const load = React.useCallback(async () => {
    const p = new URLSearchParams();
    if (examId) p.set("examId", examId);
    if (classId) p.set("classId", classId);
    if (batchId) p.set("batchId", batchId);
    const res = await fetch(`/api/org/results?${p.toString()}`, { cache: "no-store" });
    setData(await res.json());
  }, [examId, classId, batchId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const exportUrl = (fmt: "csv" | "xlsx") => {
    const p = new URLSearchParams({ format: fmt });
    if (examId) p.set("examId", examId);
    return `/api/org/results/export?${p.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
            <BarChart3 className="h-6 w-6 text-blue-600" aria-hidden="true" />
            Organization Results &amp; Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare student, class, batch, and subject-wise performance with CSV/Excel export.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href={exportUrl("csv")}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Export CSV
            </a>
          </Button>
          <Button size="sm" asChild>
            <a href={exportUrl("xlsx")}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Export Excel
            </a>
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-3">
          <Select value={examId} onChange={(e) => setExamId(e.target.value)}>
            <option value="">All Examinations</option>
            {(data?.examinations ?? []).map((e) => (
              <option key={e._id} value={e._id}>
                {e.title}
              </option>
            ))}
          </Select>
          <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">All Classes</option>
            {(data?.classes ?? []).map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
            <option value="">All Batches</option>
            {(data?.batches ?? []).map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Evaluated</p>
            <p className="mt-1 text-2xl font-bold text-navy-900">
              {data?.summary.totalEvaluated ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Average Score</p>
            <p className="mt-1 text-2xl font-bold text-blue-700">
              {data?.summary.averageScore ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Highest Score</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {data?.summary.highestScore ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Lowest Score</p>
            <p className="mt-1 text-2xl font-bold text-red-600">
              {data?.summary.lowestScore ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Avg Accuracy</p>
            <p className="mt-1 text-2xl font-bold text-navy-900">
              {data?.summary.averageAccuracy ?? 0}%
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Subject-Wise Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data?.subjectPerformance ?? []).map((sp) => (
              <div key={sp.subjectName} className="space-y-1 text-xs">
                <div className="flex justify-between font-medium">
                  <span className="text-navy-900">{sp.subjectName}</span>
                  <span>
                    Avg {sp.avgScore}/{sp.avgMaxScore} ({sp.avgAccuracy}% acc)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-blue-600"
                    style={{
                      width: `${
                        sp.avgMaxScore > 0
                          ? Math.min(100, Math.max(0, (sp.avgScore / sp.avgMaxScore) * 100))
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Class &amp; Batch Comparison</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(data?.classPerformance ?? []).map((c) => (
              <div
                key={c.className}
                className="flex justify-between rounded-lg bg-slate-50 border p-2.5"
              >
                <Badge variant="blue">{c.className} ({c.attempts})</Badge>
                <span className="font-semibold">
                  Avg {c.avgScore} &bull; {c.avgAccuracy}% acc
                </span>
              </div>
            ))}
            {(data?.batchPerformance ?? []).map((b) => (
              <div
                key={b.batchName}
                className="flex justify-between rounded-lg border p-2.5"
              >
                <span className="font-medium">Batch: {b.batchName} ({b.attempts})</span>
                <span className="font-semibold">
                  Avg {b.avgScore} &bull; {b.avgAccuracy}% acc
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Individual Student Results</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div tabIndex={0} role="region" aria-label="Results table" className="table-region">
            <table className="text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Rank</th>
                  <th scope="col" className="px-4 py-3">Student</th>
                  <th scope="col" className="px-4 py-3">Class / Batch</th>
                  <th scope="col" className="px-4 py-3">Exam</th>
                  <th scope="col" className="px-4 py-3">Score</th>
                  <th scope="col" className="px-4 py-3">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.results ?? []).map((r, i) => (
                  <tr key={r._id}>
                    <td className="px-4 py-3 font-bold">#{i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-navy-900">{r.studentName}</div>
                      <div className="font-mono text-slate-500">{r.rollNumber}</div>
                    </td>
                    <td className="px-4 py-3">
                      {r.className} {r.batches ? `• ${r.batches}` : ""}
                    </td>
                    <td className="px-4 py-3">
                      {r.examinationTitle} (Att #{r.attemptNumber})
                    </td>
                    <td className="px-4 py-3 font-bold">
                      {r.totalScore}/{r.maxScore} ({r.percentage}%)
                    </td>
                    <td className="px-4 py-3">{r.accuracy}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
