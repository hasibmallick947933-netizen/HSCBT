import { NextResponse } from "next/server";
import { requireTenantSession } from "@/lib/tenant";
import {
  Examination,
  ExaminationAssignment,
  ExaminationAttempt,
  ExaminationResult,
  Student,
  User,
} from "@/models";
import { evaluateExamWindow } from "@/lib/exam-time";

export async function GET() {
  const guard = await requireTenantSession(["STUDENT"]);
  if ("error" in guard) return guard.error;
  const { ctx } = guard;

  const student = await Student.findOne({
    userId: ctx.session.userId,
    organizationId: ctx.organizationId,
  })
    .populate("classId", "name")
    .populate("batchIds", "name code")
    .populate("subjectIds", "name code")
    .lean();

  if (!student) {
    return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  }

  const batchIds = (student.batchIds ?? []).map((b: unknown) =>
    typeof b === "object" && b !== null && "_id" in b ? (b as { _id: unknown })._id : b
  );
  const classId =
    typeof student.classId === "object" &&
    student.classId !== null &&
    "_id" in student.classId
      ? (student.classId as { _id: unknown })._id
      : student.classId;

  const assignments = await ExaminationAssignment.find({
    organizationId: ctx.organizationId,
    $or: [
      { assignAllOrgStudents: true },
      { classIds: classId },
      { batchIds: { $in: batchIds } },
      { studentIds: student._id },
    ],
  })
    .select("examinationId")
    .lean();

  const examIds = assignments.map((a) => a.examinationId);
  const now = new Date();

  const [exams, attempts, results, userDoc] = await Promise.all([
    Examination.find({
      _id: { $in: examIds },
      organizationId: ctx.organizationId,
      status: { $nin: ["DRAFT", "ARCHIVED"] },
    })
      .sort({ startTime: -1 })
      .lean(),
    ExaminationAttempt.find({
      organizationId: ctx.organizationId,
      studentUserId: ctx.session.userId,
      examinationId: { $in: examIds },
    })
      .sort({ attemptNumber: -1 })
      .lean(),
    ExaminationResult.find({
      organizationId: ctx.organizationId,
      studentUserId: ctx.session.userId,
      examinationId: { $in: examIds },
    })
      .select("-questionResults.correctOptions -questionResults.numericalAnswer")
      .lean(),
    User.findById(ctx.session.userId).select("mustChangePassword email").lean(),
  ]);

  const resMap = new Map(results.map((r) => [String(r.attemptId), r]));
  const attemptsByExam = new Map<string, typeof attempts>();
  for (const a of attempts) {
    const k = String(a.examinationId);
    const list = attemptsByExam.get(k) ?? [];
    list.push(a);
    attemptsByExam.set(k, list);
  }

  return NextResponse.json({
    serverNow: now.toISOString(),
    organization: {
      name: ctx.organizationName,
      type: ctx.organizationType,
      logoUrl: ctx.logoUrl,
    },
    student: {
      fullName: student.fullName,
      rollNumber: student.rollNumber,
      email: userDoc?.email,
      mustChangePassword: Boolean(userDoc?.mustChangePassword),
      classItem: student.classId,
      batches: student.batchIds,
      subjects: student.subjectIds,
    },
    examinations: exams.map((ex) => {
      const windowInfo = evaluateExamWindow(ex, now);
      const exAttempts = attemptsByExam.get(String(ex._id)) ?? [];
      const inProgress = exAttempts.find((a) => a.status === "IN_PROGRESS");
      const attemptsUsed = exAttempts.length;

      return {
        _id: String(ex._id),
        title: ex.title,
        description: ex.description,
        templateType: ex.templateType,
        subjects: ex.sections.map((s) => s.subjectName),
        totalQuestions: ex.totalQuestions,
        totalMarks: ex.totalMarks,
        startTime: ex.startTime,
        endTime: ex.endTime,
        durationMinutes: ex.durationMinutes,
        maxAttempts: ex.maxAttempts,
        violationPolicy: ex.violationPolicy,
        resultsPublished: ex.resultsPublished,
        windowState: windowInfo.state,
        windowReason: windowInfo.reason,
        canResume: Boolean(inProgress && now < new Date(inProgress.serverDeadlineAt)),
        canStartNew:
          !inProgress &&
          windowInfo.canStartNewAttempt &&
          (ex.maxAttempts === 0 || attemptsUsed < ex.maxAttempts),
        attemptsUsed,
        attempts: exAttempts.map((a) => {
          const r = resMap.get(String(a._id));
          return {
            _id: String(a._id),
            attemptNumber: a.attemptNumber,
            status: a.status,
            startedAt: a.startedAt,
            submittedAt: a.submittedAt,
            submissionReason: a.submissionReason,
            violationCount: a.violationCount,
            result:
              ex.resultsPublished && r
                ? {
                    totalScore: r.totalScore,
                    maxScore: r.maxScore,
                    percentage: r.percentage,
                    accuracy: r.accuracy,
                  }
                : null,
          };
        }),
      };
    }),
  });
}
