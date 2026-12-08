import { NextRequest, NextResponse } from "next/server";
import { requireTenantSession } from "@/lib/tenant";
import { ExaminationAttempt, StudentResponse, ViolationLog } from "@/models";

export async function GET(req: NextRequest) {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;
  const orgId = guard.ctx.organizationId;

  const sp = req.nextUrl.searchParams;
  const examId = sp.get("examId");
  const statusFilter = sp.get("statusFilter"); // ACTIVE | SUBMITTED | VIOLATIONS | INTERRUPTED

  const attemptQuery: Record<string, unknown> = { organizationId: orgId };
  if (examId) attemptQuery.examinationId = examId;
  if (statusFilter === "ACTIVE") {
    attemptQuery.status = "IN_PROGRESS";
  } else if (statusFilter === "SUBMITTED") {
    attemptQuery.status = {
      $in: ["SUBMITTED", "AUTO_SUBMITTED", "TERMINATED_VIOLATION"],
    };
  } else if (statusFilter === "VIOLATIONS") {
    attemptQuery.violationCount = { $gt: 0 };
  } else if (statusFilter === "INTERRUPTED") {
    attemptQuery.status = { $in: ["INTERRUPTED", "TERMINATED_VIOLATION"] };
  }

  const attempts = await ExaminationAttempt.find(attemptQuery)
    .populate("studentUserId", "fullName username")
    .populate({
      path: "studentId",
      select: "rollNumber classId batchIds",
      populate: [
        { path: "classId", select: "name" },
        { path: "batchIds", select: "name code" },
      ],
    })
    .populate("examinationId", "title violationPolicy")
    .sort({ lastHeartbeatAt: -1 })
    .limit(200)
    .lean();

  const attemptIds = attempts.map((a) => a._id);
  const answeredAgg = await StudentResponse.aggregate([
    {
      $match: {
        attemptId: { $in: attemptIds },
        status: { $in: ["ANSWERED", "ANSWERED_MARKED"] },
      },
    },
    { $group: { _id: "$attemptId", answered: { $sum: 1 } } },
  ]);
  const answeredMap = new Map(answeredAgg.map((r) => [String(r._id), r.answered]));

  const recentAlerts = await ViolationLog.find({ organizationId: orgId })
    .sort({ eventTimestamp: -1 })
    .limit(12)
    .populate("studentUserId", "fullName")
    .populate("examinationId", "title")
    .lean();

  const now = Date.now();
  const rows = attempts.map((a) => {
    const u = a.studentUserId as unknown as { fullName?: string; username?: string } | null;
    const s = a.studentId as unknown as {
      rollNumber?: string;
      classId?: { name?: string };
      batchIds?: { name: string; code: string }[];
    } | null;
    const ex = a.examinationId as unknown as { _id?: string; title?: string } | null;

    const deadlineMs = new Date(a.serverDeadlineAt).getTime();
    const timeRemainingSeconds =
      a.status === "IN_PROGRESS"
        ? Math.max(0, Math.floor((deadlineMs - now) / 1000))
        : 0;

    const hbAgeSec = Math.floor((now - new Date(a.lastHeartbeatAt).getTime()) / 1000);
    const effectiveConn =
      a.status !== "IN_PROGRESS"
        ? "ENDED"
        : a.connectionStatus === "OFFLINE" || hbAgeSec > 40
        ? "OFFLINE"
        : "ONLINE";

    return {
      _id: String(a._id),
      studentName: u?.fullName ?? "Student",
      rollNumber: s?.rollNumber ?? "",
      className: s?.classId?.name ?? "—",
      batches: (s?.batchIds ?? []).map((b) => b.name).join(", "),
      examinationId: String(ex?._id ?? ""),
      examinationName: ex?.title ?? "",
      attemptNumber: a.attemptNumber,
      attemptStatus: a.status,
      startedAt: a.startedAt,
      timeRemainingSeconds,
      questionsAnswered: answeredMap.get(String(a._id)) ?? 0,
      totalQuestions: a.questionOrder?.length ?? 0,
      tabSwitches: a.tabSwitchCount,
      focusLosses: a.focusLossCount,
      fullscreenExits: a.fullscreenExitCount,
      violationCount: a.violationCount,
      connectionStatus: effectiveConn,
      submissionReason: a.submissionReason,
    };
  });

  return NextResponse.json({
    serverNow: new Date(now).toISOString(),
    rows,
    notifications: recentAlerts,
  });
}

export async function POST(req: NextRequest) {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const { attemptId } = await req.json();
  const [attempt, violations] = await Promise.all([
    ExaminationAttempt.findOne({
      _id: attemptId,
      organizationId: guard.ctx.organizationId,
    })
      .populate("studentUserId", "fullName username")
      .populate("studentId", "rollNumber")
      .populate("examinationId", "title violationPolicy")
      .lean(),
    ViolationLog.find({
      attemptId,
      organizationId: guard.ctx.organizationId,
    })
      .sort({ eventTimestamp: -1 })
      .lean(),
  ]);

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }
  return NextResponse.json({ attempt, violations });
}
