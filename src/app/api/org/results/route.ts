import { NextRequest, NextResponse } from "next/server";
import { requireTenantSession } from "@/lib/tenant";
import { Batch, ClassModel, Examination, ExaminationResult } from "@/models";

export async function GET(req: NextRequest) {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;
  const orgId = guard.ctx.organizationId;

  const sp = req.nextUrl.searchParams;
  const examId = sp.get("examId");
  const classId = sp.get("classId");
  const batchId = sp.get("batchId");

  const query: Record<string, unknown> = { organizationId: orgId };
  if (examId) query.examinationId = examId;

  const [results, exams, classes, batches] = await Promise.all([
    ExaminationResult.find(query)
      .populate("studentUserId", "fullName username")
      .populate({
        path: "studentId",
        select: "rollNumber classId batchIds",
        populate: [
          { path: "classId", select: "name" },
          { path: "batchIds", select: "name code" },
        ],
      })
      .populate("examinationId", "title templateType resultsPublished")
      .sort({ totalScore: -1, evaluatedAt: -1 })
      .lean(),
    Examination.find({ organizationId: orgId, status: { $ne: "ARCHIVED" } })
      .select("title templateType resultsPublished")
      .sort({ startTime: -1 })
      .lean(),
    ClassModel.find({ organizationId: orgId }).select("name").lean(),
    Batch.find({ organizationId: orgId }).select("name code").lean(),
  ]);

  const filtered = results.filter((r) => {
    const s = r.studentId as unknown as {
      classId?: { _id: string; name: string };
      batchIds?: { _id: string; name: string }[];
    } | null;
    if (classId && String(s?.classId?._id ?? "") !== classId) return false;
    if (batchId && !(s?.batchIds ?? []).some((b) => String(b._id) === batchId)) {
      return false;
    }
    return true;
  });

  let sumScore = 0;
  let sumAcc = 0;
  let highest = filtered.length ? filtered[0].totalScore : 0;
  let lowest = filtered.length ? filtered[0].totalScore : 0;

  const subjectAgg = new Map<
    string,
    { scoreSum: number; maxSum: number; accSum: number; count: number }
  >();
  const classAgg = new Map<
    string,
    { name: string; scoreSum: number; accSum: number; count: number }
  >();
  const batchAgg = new Map<
    string,
    { name: string; scoreSum: number; accSum: number; count: number }
  >();

  for (const r of filtered) {
    sumScore += r.totalScore;
    sumAcc += r.accuracy;
    if (r.totalScore > highest) highest = r.totalScore;
    if (r.totalScore < lowest) lowest = r.totalScore;

    for (const sb of r.subjectBreakdown ?? []) {
      const cur = subjectAgg.get(sb.subjectName) ?? {
        scoreSum: 0,
        maxSum: 0,
        accSum: 0,
        count: 0,
      };
      cur.scoreSum += sb.score;
      cur.maxSum += sb.maxScore;
      cur.accSum += sb.accuracy;
      cur.count += 1;
      subjectAgg.set(sb.subjectName, cur);
    }

    const s = r.studentId as unknown as {
      classId?: { _id: string; name: string };
      batchIds?: { _id: string; name: string }[];
    } | null;

    if (s?.classId) {
      const cid = String(s.classId._id);
      const cc = classAgg.get(cid) ?? {
        name: s.classId.name,
        scoreSum: 0,
        accSum: 0,
        count: 0,
      };
      cc.scoreSum += r.totalScore;
      cc.accSum += r.accuracy;
      cc.count += 1;
      classAgg.set(cid, cc);
    }

    for (const b of s?.batchIds ?? []) {
      const bid = String(b._id);
      const bc = batchAgg.get(bid) ?? {
        name: b.name,
        scoreSum: 0,
        accSum: 0,
        count: 0,
      };
      bc.scoreSum += r.totalScore;
      bc.accSum += r.accuracy;
      bc.count += 1;
      batchAgg.set(bid, bc);
    }
  }

  const count = filtered.length;
  return NextResponse.json({
    examinations: exams,
    classes,
    batches,
    summary: {
      totalEvaluated: count,
      averageScore: count ? Number((sumScore / count).toFixed(2)) : 0,
      highestScore: count ? highest : 0,
      lowestScore: count ? lowest : 0,
      averageAccuracy: count ? Number((sumAcc / count).toFixed(2)) : 0,
    },
    subjectPerformance: Array.from(subjectAgg.entries()).map(([subjectName, v]) => ({
      subjectName,
      avgScore: Number((v.scoreSum / v.count).toFixed(2)),
      avgMaxScore: Number((v.maxSum / v.count).toFixed(2)),
      avgAccuracy: Number((v.accSum / v.count).toFixed(2)),
    })),
    classPerformance: Array.from(classAgg.values()).map((v) => ({
      className: v.name,
      avgScore: Number((v.scoreSum / v.count).toFixed(2)),
      avgAccuracy: Number((v.accSum / v.count).toFixed(2)),
      attempts: v.count,
    })),
    batchPerformance: Array.from(batchAgg.values()).map((v) => ({
      batchName: v.name,
      avgScore: Number((v.scoreSum / v.count).toFixed(2)),
      avgAccuracy: Number((v.accSum / v.count).toFixed(2)),
      attempts: v.count,
    })),
    results: filtered.map((r) => {
      const u = r.studentUserId as unknown as { fullName?: string } | null;
      const s = r.studentId as unknown as {
        rollNumber?: string;
        classId?: { name?: string };
        batchIds?: { name: string }[];
      } | null;
      const ex = r.examinationId as unknown as { title?: string } | null;
      return {
        _id: String(r._id),
        attemptId: String(r.attemptId),
        studentName: u?.fullName ?? "Student",
        rollNumber: s?.rollNumber ?? "",
        className: s?.classId?.name ?? "",
        batches: (s?.batchIds ?? []).map((b) => b.name).join(", "),
        examinationTitle: ex?.title ?? "",
        attemptNumber: r.attemptNumber,
        totalScore: r.totalScore,
        maxScore: r.maxScore,
        percentage: r.percentage,
        accuracy: r.accuracy,
        correctCount: r.correctCount,
        incorrectCount: r.incorrectCount,
        unansweredCount: r.unansweredCount,
      };
    }),
  });
}
