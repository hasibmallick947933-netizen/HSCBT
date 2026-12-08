import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireTenantSession } from "@/lib/tenant";
import {
  Examination,
  ExaminationAssignment,
  ExaminationAttempt,
  Question,
  Student,
  StudentResponse,
  ViolationLog,
} from "@/models";
import { computeAttemptDeadline, evaluateExamWindow } from "@/lib/exam-time";
import { finalizeAndEvaluateAttempt } from "@/lib/evaluator";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

function thresholdForPolicy(policy: string): number | null {
  if (policy === "SUBMIT_AFTER_1") return 1;
  if (policy === "SUBMIT_AFTER_2") return 2;
  if (policy === "SUBMIT_AFTER_3") return 3;
  return null;
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["STUDENT"]);
  if ("error" in guard) return guard.error;
  const { ctx } = guard;

  const { id: examId } = await context.params;
  const [student, exam, assignment] = await Promise.all([
    Student.findOne({
      userId: ctx.session.userId,
      organizationId: ctx.organizationId,
    }).lean(),
    Examination.findOne({
      _id: examId,
      organizationId: ctx.organizationId,
    }).lean(),
    ExaminationAssignment.findOne({
      examinationId: examId,
      organizationId: ctx.organizationId,
    }).lean(),
  ]);

  if (!student || !exam || !assignment) {
    return NextResponse.json(
      { error: "Examination not found in your organization." },
      { status: 404 }
    );
  }

  const studBatchSet = new Set((student.batchIds ?? []).map((b) => String(b)));
  const assigned =
    assignment.assignAllOrgStudents ||
    assignment.classIds.some((c) => String(c) === String(student.classId)) ||
    assignment.batchIds.some((b) => studBatchSet.has(String(b))) ||
    assignment.studentIds.some((s) => String(s) === String(student._id));

  if (!assigned) {
    return NextResponse.json(
      { error: "You are not assigned to this examination." },
      { status: 403 }
    );
  }

  const now = new Date();
  let attempt = await ExaminationAttempt.findOne({
    organizationId: ctx.organizationId,
    examinationId: examId,
    studentUserId: ctx.session.userId,
    status: "IN_PROGRESS",
  });

  const browserSessionId = crypto.randomBytes(12).toString("hex");

  if (attempt) {
    if (now >= new Date(attempt.serverDeadlineAt)) {
      await finalizeAndEvaluateAttempt({
        attemptId: String(attempt._id),
        finalStatus: "AUTO_SUBMITTED",
        submissionReason: "Auto-submitted: examination deadline reached.",
      });
      return NextResponse.json(
        {
          expired: true,
          error: "Examination deadline reached. Attempt was automatically submitted.",
        },
        { status: 409 }
      );
    }

    const gapMs = now.getTime() - new Date(attempt.lastHeartbeatAt).getTime();
    if (gapMs > 45_000) {
      attempt.violationCount += 1;
      const threshold = thresholdForPolicy(exam.violationPolicy);
      const shouldTerminate =
        threshold !== null && attempt.violationCount >= threshold;
      const reason = shouldTerminate
        ? `Auto-submitted on reconnect: unexpected session interruption (${Math.round(gapMs / 1000)}s) triggered ${exam.violationPolicy}.`
        : undefined;

      await ViolationLog.create({
        organizationId: ctx.organizationId,
        studentUserId: ctx.session.userId,
        studentId: student._id,
        examinationId: exam._id,
        attemptId: attempt._id,
        eventType: "UNEXPECTED_TERMINATION",
        classification: "SUSPECTED",
        eventTimestamp: now,
        violationNumber: attempt.violationCount,
        sessionId: browserSessionId,
        actionTaken: shouldTerminate ? "AUTO_SUBMITTED" : "WARNING_ISSUED",
        submissionReason: reason,
        details: `Heartbeat gap of ${Math.round(gapMs / 1000)}s detected on reconnect.`,
      });

      await attempt.save();
      if (shouldTerminate && reason) {
        await finalizeAndEvaluateAttempt({
          attemptId: String(attempt._id),
          finalStatus: "TERMINATED_VIOLATION",
          submissionReason: reason,
        });
        return NextResponse.json(
          { terminated: true, error: reason },
          { status: 409 }
        );
      }
    }

    attempt.browserSessionId = browserSessionId;
    attempt.lastHeartbeatAt = now;
    attempt.connectionStatus = "ONLINE";
    await attempt.save();
  } else {
    const windowInfo = evaluateExamWindow(exam, now);
    if (!windowInfo.canStartNewAttempt) {
      return NextResponse.json(
        { error: windowInfo.reason || "Examination window is closed." },
        { status: 403 }
      );
    }

    const previousCount = await ExaminationAttempt.countDocuments({
      organizationId: ctx.organizationId,
      examinationId: examId,
      studentUserId: ctx.session.userId,
    });
    if (exam.maxAttempts > 0 && previousCount >= exam.maxAttempts) {
      return NextResponse.json(
        { error: `Maximum attempts (${exam.maxAttempts}) reached.` },
        { status: 403 }
      );
    }

    const questionOrder: {
      sectionName: string;
      subjectId: unknown;
      subjectName: string;
      questionId: unknown;
      orderIndex: number;
    }[] = [];

    let orderIdx = 0;
    for (const sec of exam.sections) {
      let qIds = [...sec.questionIds];
      if (exam.shuffleQuestions) {
        qIds = qIds.sort(() => Math.random() - 0.5);
      }
      for (const qId of qIds) {
        questionOrder.push({
          sectionName: sec.name,
          subjectId: sec.subjectId,
          subjectName: sec.subjectName,
          questionId: qId,
          orderIndex: orderIdx++,
        });
      }
    }

    if (questionOrder.length === 0) {
      return NextResponse.json(
        { error: "Examination has no questions." },
        { status: 400 }
      );
    }

    attempt = await ExaminationAttempt.create({
      organizationId: ctx.organizationId,
      examinationId: exam._id,
      studentUserId: ctx.session.userId,
      studentId: student._id,
      attemptNumber: previousCount + 1,
      status: "IN_PROGRESS",
      startedAt: now,
      serverDeadlineAt: computeAttemptDeadline(now, exam.durationMinutes, exam.endTime),
      browserSessionId,
      lastHeartbeatAt: now,
      connectionStatus: "ONLINE",
      questionOrder,
    });

    await StudentResponse.insertMany(
      questionOrder.map((item) => ({
        organizationId: ctx.organizationId,
        attemptId: attempt!._id,
        examinationId: exam._id,
        studentUserId: ctx.session.userId,
        questionId: item.questionId,
        selectedOptions: [],
        numericalValue: null,
        status: "NOT_VISITED",
        timeSpentSeconds: 0,
      }))
    );
  }

  const qIds = attempt.questionOrder.map((q) => q.questionId);
  const [rawQuestions, responses] = await Promise.all([
    Question.find({ _id: { $in: qIds }, organizationId: ctx.organizationId })
      .select("-correctOptions -numericalAnswer -explanation")
      .lean(),
    StudentResponse.find({ attemptId: attempt._id }).lean(),
  ]);

  const qMap = new Map(rawQuestions.map((q) => [String(q._id), q]));
  const respMap = new Map(responses.map((r) => [String(r.questionId), r]));
  const secMarks = new Map(
    exam.sections.map((s) => [
      String(s.subjectId),
      { positive: s.defaultPositiveMarks, negative: s.defaultNegativeMarks },
    ])
  );

  const questionsPayload = attempt.questionOrder
    .map((item) => {
      const q = qMap.get(String(item.questionId));
      if (!q) return null;
      const resp = respMap.get(String(item.questionId));
      const m = secMarks.get(String(item.subjectId));
      return {
        orderIndex: item.orderIndex,
        sectionName: item.sectionName,
        subjectId: String(item.subjectId),
        subjectName: item.subjectName,
        questionId: String(q._id),
        type: q.type,
        prompt: q.prompt,
        imageUrl: q.imageUrl,
        options: q.options ?? [],
        positiveMarks: m?.positive ?? q.positiveMarks,
        negativeMarks: m?.negative ?? q.negativeMarks,
        response: {
          selectedOptions: resp?.selectedOptions ?? [],
          numericalValue: resp?.numericalValue ?? null,
          status: resp?.status ?? "NOT_VISITED",
          timeSpentSeconds: resp?.timeSpentSeconds ?? 0,
        },
      };
    })
    .filter(Boolean);

  return NextResponse.json({
    serverNow: now.toISOString(),
    organization: {
      name: ctx.organizationName,
      logoUrl: ctx.logoUrl,
    },
    attempt: {
      _id: String(attempt._id),
      attemptNumber: attempt.attemptNumber,
      startedAt: attempt.startedAt,
      serverDeadlineAt: attempt.serverDeadlineAt,
      browserSessionId: attempt.browserSessionId,
      violationCount: attempt.violationCount,
    },
    examination: {
      _id: String(exam._id),
      title: exam.title,
      durationMinutes: exam.durationMinutes,
      violationPolicy: exam.violationPolicy,
      resultsPublished: exam.resultsPublished,
    },
    student: {
      fullName: student.fullName,
      rollNumber: student.rollNumber,
    },
    questions: questionsPayload,
  });
}
