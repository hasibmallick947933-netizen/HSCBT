"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, XCircle, MinusCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BrandLogo } from "@/components/ui/brand-logo";
import { MathRenderer } from "@/components/ui/math-renderer";

interface StudentResultPayload {
  organization: { name: string; logoUrl?: string };
  examination: { title: string };
  attempt: {
    attemptNumber: number;
    status: string;
    submissionReason?: string;
    violationCount: number;
  };
  result: {
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    totalScore: number;
    maxScore: number;
    percentage: number;
    accuracy: number;
    subjectBreakdown: {
      subjectName: string;
      score: number;
      maxScore: number;
      correctCount: number;
      incorrectCount: number;
      unansweredCount: number;
      accuracy: number;
    }[];
    questionResults: {
      questionId: string;
      subjectName: string;
      questionType: string;
      prompt: string;
      options: { key: string; text: string }[];
      selectedOptions: string[];
      numericalValue: number | null;
      correctOptions: string[];
      numericalAnswer?: { value: number };
      isCorrect: boolean;
      isUnanswered: boolean;
      marksAwarded: number;
      explanation: string;
    }[];
  };
}

export default function StudentResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [data, setData] = React.useState<StudentResultPayload | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch(`/api/student/results/${attemptId}`, { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Result unavailable");
        setData(j);
      })
      .catch((e) => setError(e.message));
  }, [attemptId]);

  if (error) {
    return (
      <main id="main-content" className="min-h-screen w-full bg-bone-200 p-4 sm:p-6 lg:p-8 space-y-4">
        <Link href="/student" className="inline-flex items-center gap-1 text-sm font-medium text-ignition-700 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Dashboard
        </Link>
        <div role="alert" className="rounded-xl border border-graphite-300 bg-bone-50 p-4 text-sm text-graphite-900">
          {error}
        </div>
      </main>
    );
  }

  if (!data) return <p className="min-h-screen w-full bg-bone-200 p-6 text-sm text-graphite-600">Loading scorecard...</p>;
  const r = data.result;

  return (
    <main id="main-content" className="min-h-screen w-full bg-bone-200 space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/student"
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-navy-900">
            {data.examination.title} — Scorecard
          </h1>
          <p className="text-xs text-slate-500">
            Attempt #{data.attempt.attemptNumber} &bull; {data.attempt.submissionReason}
          </p>
        </div>
        <BrandLogo name={data.organization.name} logoUrl={data.organization.logoUrl} />
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Final Score</p>
            <p className="text-2xl font-bold text-navy-900">
              {r.totalScore} / {r.maxScore}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Percentage</p>
            <p className="text-2xl font-bold text-blue-700">{r.percentage}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Accuracy</p>
            <p className="text-2xl font-bold text-emerald-700">{r.accuracy}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">C / I / U</p>
            <p className="text-lg font-bold">
              {r.correctCount} / {r.incorrectCount} / {r.unansweredCount}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Subject-Wise Score</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div tabIndex={0} role="region" aria-label="Subject scores" className="table-region">
            <table className="text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Subject</th>
                  <th scope="col" className="px-4 py-3">Score</th>
                  <th scope="col" className="px-4 py-3">Correct</th>
                  <th scope="col" className="px-4 py-3">Incorrect</th>
                  <th scope="col" className="px-4 py-3">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {r.subjectBreakdown.map((sb) => (
                  <tr key={sb.subjectName}>
                    <td className="px-4 py-3 font-semibold text-navy-900">{sb.subjectName}</td>
                    <td className="px-4 py-3">
                      {sb.score} / {sb.maxScore}
                    </td>
                    <td className="px-4 py-3 text-emerald-700">{sb.correctCount}</td>
                    <td className="px-4 py-3 text-red-600">{sb.incorrectCount}</td>
                    <td className="px-4 py-3">{sb.accuracy}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-navy-900">Question Review</h2>
        {r.questionResults.map((qr, i) => (
          <Card key={qr.questionId}>
            <CardContent className="p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <Badge variant="default">Q{i + 1}</Badge>
                <Badge variant="blue">{qr.subjectName}</Badge>
                {qr.isUnanswered ? (
                  <Badge variant="neutral">
                    <MinusCircle className="h-3 w-3" aria-hidden="true" />
                    Unanswered ({qr.marksAwarded})
                  </Badge>
                ) : qr.isCorrect ? (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Correct (+{qr.marksAwarded})
                  </Badge>
                ) : (
                  <Badge variant="danger">
                    <XCircle className="h-3 w-3" aria-hidden="true" />
                    Incorrect ({qr.marksAwarded})
                  </Badge>
                )}
              </div>
              <MathRenderer content={qr.prompt} className="text-sm text-slate-900" />
              {qr.explanation ? (
                <div className="rounded bg-blue-50/50 p-2.5 text-xs text-slate-700">
                  <strong>Explanation:</strong>
                  <MathRenderer content={qr.explanation} />
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </section>
    </main>
  );
}
