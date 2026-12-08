import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantSession } from "@/lib/tenant";
import { Examination, ExaminationAttempt, ViolationLog } from "@/models";
import { finalizeAndEvaluateAttempt } from "@/lib/evaluator";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

const eventSchema = z.object({
  eventType: z.enum([
    "HEARTBEAT",
    "TAB_SWITCH",
    "VISIBILITY_CHANGE",
    "WINDOW_BLUR",
    "FULLSCREEN_EXIT",
    "RELOAD_ATTEMPT",
    "PAGE_CLOSE",
    "CONNECTION_LOSS",
    "UNEXPECTED_TERMINATION",
  ]),
  browserSessionId: z.string().min(4),
  details: z.string().max(400).optional(),
});

const SUSPECTED_TYPES = new Set([
  "WINDOW_BLUR",
  "PAGE_CLOSE",
  "CONNECTION_LOSS",
  "UNEXPECTED_TERMINATION",
]);

function thresholdForPolicy(policy: string): number | null {
  if (policy === "SUBMIT_AFTER_1") return 1;
  if (policy === "SUBMIT_AFTER_2") return 2;
  if (policy === "SUBMIT_AFTER_3") return 3;
  return null;
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["STUDENT"]);
  if ("error" in guard) return guard.error;
  const { ctx } = guard;

  const { attemptId } = await context.params;
  const body = await req.json();
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid event payload" }, { status: 400 });
  }

  const attempt = await ExaminationAttempt.findOne({
    _id: attemptId,
    organizationId: ctx.organizationId,
    studentUserId: ctx.session.userId,
  });

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }

  const now = new Date();
  if (attempt.status !== "IN_PROGRESS") {
    return NextResponse.json({
      status: attempt.status,
      terminated: attempt.status === "TERMINATED_VIOLATION",
      autoSubmitted: true,
      serverNow: now.toISOString(),
    });
  }

  if (now >= new Date(attempt.serverDeadlineAt)) {
    await finalizeAndEvaluateAttempt({
      attemptId,
      finalStatus: "AUTO_SUBMITTED",
      submissionReason: "Auto-submitted: examination deadline reached.",
    });
    return NextResponse.json({
      autoSubmitted: true,
      terminated: false,
      submissionReason: "Auto-submitted: examination deadline reached.",
      serverNow: now.toISOString(),
    });
  }

  const { eventType, browserSessionId, details } = parsed.data;

  if (eventType === "HEARTBEAT") {
    attempt.lastHeartbeatAt = now;
    attempt.connectionStatus = "ONLINE";
    await attempt.save();
    return NextResponse.json({
      ok: true,
      serverNow: now.toISOString(),
      secondsRemaining: Math.max(
        0,
        Math.floor((new Date(attempt.serverDeadlineAt).getTime() - now.getTime()) / 1000)
      ),
      violationCount: attempt.violationCount,
    });
  }

  const exam = await Examination.findOne({
    _id: attempt.examinationId,
    organizationId: ctx.organizationId,
  }).lean();
  if (!exam) {
    return NextResponse.json({ error: "Examination not found." }, { status: 404 });
  }

  const countsAsStrike = eventType !== "CONNECTION_LOSS";
  const incPatch: Record<string, number> = {};
  if (countsAsStrike) incPatch.violationCount = 1;
  if (eventType === "TAB_SWITCH" || eventType === "VISIBILITY_CHANGE") {
    incPatch.tabSwitchCount = 1;
  } else if (eventType === "WINDOW_BLUR") {
    incPatch.focusLossCount = 1;
  } else if (eventType === "FULLSCREEN_EXIT") {
    incPatch.fullscreenExitCount = 1;
  } else if (eventType === "RELOAD_ATTEMPT") {
    incPatch.reloadAttemptCount = 1;
  }

  const updatedAttempt = await ExaminationAttempt.findOneAndUpdate(
    { _id: attempt._id, status: "IN_PROGRESS" },
    {
      $inc: incPatch,
      $set: {
        lastHeartbeatAt: now,
        connectionStatus: eventType === "CONNECTION_LOSS" ? "OFFLINE" : "ONLINE",
      },
    },
    { new: true }
  );

  if (!updatedAttempt) {
    return NextResponse.json({ autoSubmitted: true, serverNow: now.toISOString() });
  }

  const threshold = thresholdForPolicy(exam.violationPolicy);
  const shouldTerminate =
    countsAsStrike && threshold !== null && updatedAttempt.violationCount >= threshold;

  const submissionReason = shouldTerminate
    ? `Auto-submitted: violation policy (${exam.violationPolicy}) triggered by ${eventType} (violation #${updatedAttempt.violationCount}).`
    : undefined;

  await ViolationLog.create({
    organizationId: ctx.organizationId,
    studentUserId: ctx.session.userId,
    studentId: attempt.studentId,
    examinationId: exam._id,
    attemptId: attempt._id,
    eventType,
    classification: SUSPECTED_TYPES.has(eventType) ? "SUSPECTED" : "DETECTED",
    eventTimestamp: now,
    violationNumber: updatedAttempt.violationCount,
    sessionId: browserSessionId,
    actionTaken: shouldTerminate
      ? "AUTO_SUBMITTED"
      : countsAsStrike
      ? "WARNING_ISSUED"
      : "LOGGED",
    submissionReason,
    details,
  });

  if (shouldTerminate && submissionReason) {
    await finalizeAndEvaluateAttempt({
      attemptId: String(attempt._id),
      finalStatus: "TERMINATED_VIOLATION",
      submissionReason,
    });
  }

  return NextResponse.json({
    ok: true,
    terminated: shouldTerminate,
    violationCount: updatedAttempt.violationCount,
    threshold,
    policy: exam.violationPolicy,
    submissionReason,
    serverNow: now.toISOString(),
  });
}
