import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireTenantSession } from "@/lib/tenant";
import { ExaminationResult } from "@/models";

export async function GET(req: NextRequest) {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const format = req.nextUrl.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const examId = req.nextUrl.searchParams.get("examId");

  const query: Record<string, unknown> = { organizationId: guard.ctx.organizationId };
  if (examId) query.examinationId = examId;

  const results = await ExaminationResult.find(query)
    .populate("studentUserId", "fullName")
    .populate({
      path: "studentId",
      select: "rollNumber classId",
      populate: { path: "classId", select: "name" },
    })
    .populate("examinationId", "title")
    .sort({ totalScore: -1 })
    .lean();

  const rows = results.map((r, idx) => {
    const u = r.studentUserId as unknown as { fullName?: string } | null;
    const s = r.studentId as unknown as {
      rollNumber?: string;
      classId?: { name?: string };
    } | null;
    const ex = r.examinationId as unknown as { title?: string } | null;
    return {
      Rank: idx + 1,
      RollNumber: s?.rollNumber ?? "",
      StudentName: u?.fullName ?? "",
      Class: s?.classId?.name ?? "",
      Examination: ex?.title ?? "",
      Attempt: r.attemptNumber,
      Score: r.totalScore,
      MaxScore: r.maxScore,
      Percentage: r.percentage,
      AccuracyPercent: r.accuracy,
      Correct: r.correctCount,
      Incorrect: r.incorrectCount,
      Unanswered: r.unansweredCount,
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Results");

  if (format === "xlsx") {
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="org-results-report.xlsx"`,
      },
    });
  }

  return new NextResponse(XLSX.utils.sheet_to_csv(ws), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="org-results-report.csv"`,
    },
  });
}
