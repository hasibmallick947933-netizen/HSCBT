import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantSession } from "@/lib/tenant";
import { ExaminationAttempt, StudentResponse } from "@/models";
import { finalizeAndEvaluateAttempt } from "@/lib/evaluator";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

const responseSchema = z.object({
  questionId: z.string(),
  selectedOptions: z.array(z.string()).default([]),
  numericalValue: z.number().nullable().default(null),
  status: z.enum([
    "NOT_VISITED",
    "VISITED_UNANSWERED",
    "ANSWERED",
    "MARKED_REVIEW",
    "ANSWERED_MARKED",
  ]),
  timeSpentSeconds: z.number().min(0).default(0),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["STUDENT"]);
  if ("error" in guard) return guard.error;

  const { attemptId } = await context.params;
  const body = await req.json();
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid response payload" }, { status: 400 });
  }

  const attempt = await ExaminationAttempt.findOne({
    _id: attemptId,
    organizationId: guard.ctx.organizationId,
    studentUserId: guard.ctx.session.userId,
  });

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }
  if (attempt.status !== "IN_PROGRESS") {
    return NextResponse.json(
      { alreadySubmitted: true, status: attempt.status },
      { status: 409 }
    );
  }

  const now = new Date();
  if (now >= new Date(attempt.serverDeadlineAt)) {
    await finalizeAndEvaluateAttempt({
      attemptId,
      finalStatus: "AUTO_SUBMITTED",
      submissionReason: "Auto-submitted: examination deadline reached.",
    });
    return NextResponse.json(
      { autoSubmitted: true, reason: "Examination deadline reached." },
      { status: 409 }
    );
  }

  const d = parsed.data;
  await StudentResponse.findOneAndUpdate(
    { attemptId: attempt._id, questionId: d.questionId },
    {
      $set: {
        organizationId: guard.ctx.organizationId,
        selectedOptions: d.selectedOptions,
        numericalValue: d.numericalValue,
        status: d.status,
        timeSpentSeconds: d.timeSpentSeconds,
        visitedAt: now,
      },
    },
    { upsert: true }
  );

  return NextResponse.json({ ok: true, savedAt: now.toISOString() });
}
