import { NextRequest, NextResponse } from "next/server";
import { requireTenantSession } from "@/lib/tenant";
import { Examination, ExaminationAttempt, ExaminationResult, Question } from "@/models";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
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
  if (!exam) {
    return NextResponse.json({ error: "Examination not found." }, { status: 404 });
  }

  if (!exam.resultsPublished) {
    return NextResponse.json(
      { error: "Results have not been published by your organization yet." },
      { status: 403 }
    );
  }

  const result = await ExaminationResult.findOne({
    attemptId,
    organizationId: guard.ctx.organizationId,
  }).lean();
  if (!result) {
    return NextResponse.json({ error: "Evaluation pending." }, { status: 404 });
  }

  const qIds = result.questionResults.map((qr) => qr.questionId);
  const questions = await Question.find({
    _id: { $in: qIds },
    organizationId: guard.ctx.organizationId,
  }).lean();
  const qMap = new Map(questions.map((q) => [String(q._id), q]));

  return NextResponse.json({
    organization: {
      name: guard.ctx.organizationName,
      logoUrl: guard.ctx.logoUrl,
    },
    examination: { title: exam.title },
    attempt: {
      attemptNumber: attempt.attemptNumber,
      status: attempt.status,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      submissionReason: attempt.submissionReason,
      violationCount: attempt.violationCount,
    },
    result: {
      ...result,
      questionResults: result.questionResults.map((qr) => {
        const q = qMap.get(String(qr.questionId));
        return {
          ...qr,
          questionId: String(qr.questionId),
          prompt: q?.prompt ?? "",
          options: q?.options ?? [],
          explanation: q?.explanation ?? "",
        };
      }),
    },
  });
}
