"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Globe, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { formatDateTimeIST } from "@/lib/utils";

export default function OrgExamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = React.useState<{
    examination: {
      _id: string;
      title: string;
      windowState: string;
      startTime: string;
      endTime: string;
      durationMinutes: number;
      maxAttempts: number;
      violationPolicy: string;
      resultsPublished: boolean;
    };
    attempts: {
      _id: string;
      attemptNumber: number;
      status: string;
      startedAt: string;
      submissionReason?: string;
      violationCount: number;
      studentUserId?: { fullName?: string };
      studentId?: { rollNumber?: string; classId?: { name?: string } };
      result?: { totalScore: number; maxScore: number; percentage: number } | null;
    }[];
  } | null>(null);
  const [policy, setPolicy] = React.useState("SUBMIT_AFTER_1");
  const [maxAttempts, setMaxAttempts] = React.useState(1);
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const res = await fetch(`/api/org/examinations/${id}`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setData(json);
      setPolicy(json.examination.violationPolicy);
      setMaxAttempts(json.examination.maxAttempts);
    }
  }, [id]);

  React.useEffect(() => {
    load();
  }, [load]);

  const updatePolicy = async (patch: Record<string, unknown>, note: string) => {
    const res = await fetch(`/api/org/examinations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setMsg(note);
      load();
    }
  };

  if (!data) return <p className="text-sm text-slate-500">Loading examination...</p>;
  const ex = data.examination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/org/examinations"
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Schedule
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-navy-900">{ex.title}</h1>
        </div>
        <Button
          variant={ex.resultsPublished ? "outline" : "accent"}
          onClick={() =>
            updatePolicy(
              { resultsPublished: !ex.resultsPublished },
              `Results ${!ex.resultsPublished ? "published" : "hidden"}.`
            )
          }
        >
          {ex.resultsPublished ? (
            <>
              <Lock className="h-4 w-4" aria-hidden="true" />
              Hide Results
            </>
          ) : (
            <>
              <Globe className="h-4 w-4" aria-hidden="true" />
              Publish Results
            </>
          )}
        </Button>
      </div>

      {msg ? (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {msg}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Retest &amp; Strict Anti-Cheating Policy</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3 items-end">
          <div className="space-y-1">
            <label className="text-xs font-medium">Violation Policy</label>
            <Select value={policy} onChange={(e) => setPolicy(e.target.value)}>
              <option value="SUBMIT_AFTER_1">Strict: Submit After 1st Violation</option>
              <option value="SUBMIT_AFTER_2">Submit After 2nd Violation</option>
              <option value="SUBMIT_AFTER_3">Submit After 3rd Violation</option>
              <option value="WARNING_ONLY">Warning Only</option>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Max Attempts (0 = Unlimited)</label>
            <Input
              type="number"
              min={0}
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(Number(e.target.value))}
            />
          </div>
          <Button
            onClick={() =>
              updatePolicy(
                { violationPolicy: policy, maxAttempts },
                "Examination policy & retest limit updated."
              )
            }
          >
            Save Policy
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Attempts ({data.attempts.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div tabIndex={0} role="region" aria-label="Attempts table" className="table-region">
            <table className="text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Student</th>
                  <th scope="col" className="px-4 py-3">Attempt #</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Score</th>
                  <th scope="col" className="px-4 py-3">Violations</th>
                  <th scope="col" className="px-4 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.attempts.map((a) => (
                  <tr key={a._id}>
                    <td className="px-4 py-3 font-medium text-navy-900">
                      {a.studentUserId?.fullName ?? "Student"} ({a.studentId?.rollNumber})
                      <div className="text-xs text-slate-500">{formatDateTimeIST(a.startedAt)}</div>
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
                        {a.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {a.result ? `${a.result.totalScore}/${a.result.maxScore}` : "—"}
                    </td>
                    <td className="px-4 py-3">{a.violationCount}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {a.submissionReason ?? "—"}
                    </td>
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
