import { NextResponse } from "next/server";
import { requireTenantSession } from "@/lib/tenant";
import {
  Batch,
  ClassModel,
  Examination,
  ExaminationAttempt,
  Organization,
  Student,
  Subject,
  ViolationLog,
} from "@/models";

export async function GET() {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;
  const { ctx } = guard;

  const orgId = ctx.organizationId;
  const now = new Date();

  const [
    org,
    studentCount,
    subjectCount,
    classCount,
    batchCount,
    exams,
    totalAttempts,
    activeAttempts,
    recentViolations,
    autoSubmittedCount,
  ] = await Promise.all([
    Organization.findById(orgId)
      .select(
        "name orgCode adminCode type logoUrl maxStudentCapacity status paymentStatus subscriptionPlan subscriptionAmountInr subscriptionStatus subscriptionStartDate subscriptionExpiryDate planPlaceholder"
      )
      .lean(),
    Student.countDocuments({ organizationId: orgId }),
    Subject.countDocuments({ organizationId: orgId, isActive: true }),
    ClassModel.countDocuments({ organizationId: orgId, isActive: true }),
    Batch.countDocuments({ organizationId: orgId, isActive: true }),
    Examination.find({ organizationId: orgId, status: { $ne: "ARCHIVED" } })
      .sort({ startTime: -1 })
      .lean(),
    ExaminationAttempt.countDocuments({ organizationId: orgId }),
    ExaminationAttempt.countDocuments({ organizationId: orgId, status: "IN_PROGRESS" }),
    ViolationLog.find({ organizationId: orgId })
      .sort({ eventTimestamp: -1 })
      .limit(10)
      .populate("studentUserId", "fullName username")
      .populate("examinationId", "title")
      .lean(),
    ExaminationAttempt.countDocuments({
      organizationId: orgId,
      status: "TERMINATED_VIOLATION",
    }),
  ]);

  let upcomingExaminations = 0;
  let liveExaminations = 0;
  let completedExaminations = 0;

  const recentExams = exams.slice(0, 6).map((ex) => {
    const start = new Date(ex.startTime);
    const end = new Date(ex.endTime);
    let computedState: string = ex.status;
    if (ex.status !== "DRAFT") {
      if (now < start) {
        computedState = "UPCOMING";
        upcomingExaminations += 1;
      } else if (now >= start && now <= end && ex.status !== "COMPLETED") {
        computedState = "LIVE";
        liveExaminations += 1;
      } else {
        computedState = "COMPLETED";
        completedExaminations += 1;
      }
    }
    return {
      _id: String(ex._id),
      title: ex.title,
      templateType: ex.templateType,
      totalQuestions: ex.totalQuestions,
      durationMinutes: ex.durationMinutes,
      startTime: ex.startTime,
      endTime: ex.endTime,
      computedState,
      resultsPublished: ex.resultsPublished,
    };
  });

  // Count remaining exams beyond slice(0,6)
  for (const ex of exams.slice(6)) {
    if (ex.status === "DRAFT") continue;
    const start = new Date(ex.startTime);
    const end = new Date(ex.endTime);
    if (now < start) upcomingExaminations += 1;
    else if (now <= end && ex.status !== "COMPLETED") liveExaminations += 1;
    else completedExaminations += 1;
  }

  return NextResponse.json({
    serverNow: now.toISOString(),
    organization: org,
    subscription: ctx.subscription,
    stats: {
      studentCount,
      maxStudentCapacity: ctx.maxStudentCapacity,
      remainingCapacity: Math.max(0, ctx.maxStudentCapacity - studentCount),
      subjectCount,
      classCount,
      batchCount,
      totalExaminations: exams.length,
      upcomingExaminations,
      liveExaminations,
      completedExaminations,
      totalAttempts,
      activeAttempts,
      autoSubmittedCount,
    },
    recentExams,
    recentViolations,
  });
}
