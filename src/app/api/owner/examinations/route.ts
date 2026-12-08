import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Examination, ExaminationAttempt, ViolationLog } from "@/models";
import { evaluateExamWindow } from "@/lib/exam-time";

export async function GET(req: NextRequest) {
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  await connectDB();
  const orgId = req.nextUrl.searchParams.get("organizationId");
  const query: Record<string, unknown> = { status: { $ne: "ARCHIVED" } };
  if (orgId) query.organizationId = orgId;

  const exams = await Examination.find(query)
    .populate("organizationId", "name orgCode type")
    .sort({ startTime: -1 })
    .limit(150)
    .lean();

  const examIds = exams.map((e) => e._id);
  const [attemptCounts, violationCounts] = await Promise.all([
    ExaminationAttempt.aggregate([
      { $match: { examinationId: { $in: examIds } } },
      { $group: { _id: "$examinationId", count: { $sum: 1 } } },
    ]),
    ViolationLog.aggregate([
      { $match: { examinationId: { $in: examIds } } },
      { $group: { _id: "$examinationId", count: { $sum: 1 } } },
    ]),
  ]);

  const attMap = new Map(attemptCounts.map((a) => [String(a._id), a.count]));
  const vioMap = new Map(violationCounts.map((v) => [String(v._id), v.count]));
  const now = new Date();

  return NextResponse.json({
    examinations: exams.map((e) => ({
      ...e,
      _id: String(e._id),
      windowState: evaluateExamWindow(e, now).state,
      attemptCount: attMap.get(String(e._id)) ?? 0,
      violationCount: vioMap.get(String(e._id)) ?? 0,
    })),
  });
}
