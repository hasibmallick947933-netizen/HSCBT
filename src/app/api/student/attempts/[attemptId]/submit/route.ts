import { NextRequest, NextResponse } from "next/server";
import { requireTenantSession } from "@/lib/tenant";
import { Examination, ExaminationAttempt } from "@/models";
import { finalizeAndEvaluateAttempt } from "@/lib/evaluator";
import { csrfForbiddenResponse, getClientIp, verifyCsrfOrigin } from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["STUDENT"]);
  if ("error" in guard) return guard.error;

  const { attemptId } = await context.params;
  const attempt = await ExaminationAttempt.findOne({
    _id: attemptId,
    organizationId: guard.ctx.organizationId,
    studentUserId: guard.ctx.session.userId,
  }).lean();

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }

  const exam = await Examination.findOne({
    _id: attempt.examinationId,
    organizationId: guard.ctx.organizationId,
  }).lean();

  const now = new Date();
  const isExpired = now >= new Date(attempt.serverDeadlineAt);

  const { result, alreadySubmitted } = await finalizeAndEvaluateAttempt({
    attemptId,
    finalStatus: isExpired ? "AUTO_SUBMITTED" : "SUBMITTED",
    submissionReason: isExpired
      ? "Auto-submitted: examination deadline reached."
      : "Submitted manually by student.",
  });

  if (!alreadySubmitted) {
    await recordAuditLog({
      organizationId: guard.ctx.organizationId,
      actorUserId: guard.ctx.session.userId,
      actorRole: "STUDENT",
      action: "EXAM_SUBMITTED",
      targetType: "ExaminationAttempt",
      targetId: attemptId,
      details: `Attempt #${attempt.attemptNumber}: ${result.totalScore}/${result.maxScore}`,
      ipAddress: getClientIp(req),
    });
  }

  return NextResponse.json({
    ok: true,
    alreadySubmitted,
    resultsPublished: Boolean(exam?.resultsPublished),
    summary: exam?.resultsPublished
      ? {
          totalScore: result.totalScore,
          maxScore: result.maxScore,
          percentage: result.percentage,
          accuracy: result.accuracy,
          correctCount: result.correctCount,
          incorrectCount: result.incorrectCount,
          unansweredCount: result.unansweredCount,
        }
      : {
          message:
            "Submitted successfully. Results will appear once published by your organization.",
        },
  });
}
