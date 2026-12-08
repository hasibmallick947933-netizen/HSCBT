import { NextRequest, NextResponse } from "next/server";
import { requireActiveSubscription, requireTenantSession } from "@/lib/tenant";
import {
  Examination,
  ExaminationAssignment,
  ExaminationAttempt,
  ExaminationResult,
  Question,
} from "@/models";
import { evaluateExamWindow } from "@/lib/exam-time";
import { csrfForbiddenResponse, getClientIp, verifyCsrfOrigin } from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const { id } = await context.params;
  const orgId = guard.ctx.organizationId;

  const [exam, assignment, attempts, results] = await Promise.all([
    Examination.findOne({ _id: id, organizationId: orgId })
      .populate("classIds", "name")
      .populate("batchIds", "name code")
      .populate("subjectIds", "name")
      .lean(),
    ExaminationAssignment.findOne({ examinationId: id, organizationId: orgId }).lean(),
    ExaminationAttempt.find({ examinationId: id, organizationId: orgId })
      .populate("studentUserId", "fullName username")
      .populate({
        path: "studentId",
        select: "rollNumber classId",
        populate: { path: "classId", select: "name" },
      })
      .sort({ startedAt: -1 })
      .lean(),
    ExaminationResult.find({ examinationId: id, organizationId: orgId }).lean(),
  ]);

  if (!exam) {
    return NextResponse.json({ error: "Examination not found." }, { status: 404 });
  }

  const allQIds = exam.sections.flatMap((s) => s.questionIds);
  const qDocs = await Question.find({ _id: { $in: allQIds }, organizationId: orgId }).lean();
  const qMap = new Map(qDocs.map((q) => [String(q._id), q]));
  const resMap = new Map(results.map((r) => [String(r.attemptId), r]));

  return NextResponse.json({
    examination: {
      ...exam,
      _id: String(exam._id),
      windowState: evaluateExamWindow(exam, new Date()).state,
    },
    assignment,
    sectionsWithQuestions: exam.sections.map((s) => ({
      ...s,
      questions: s.questionIds.map((qId) => qMap.get(String(qId))).filter(Boolean),
    })),
    attempts: attempts.map((a) => ({
      ...a,
      _id: String(a._id),
      result: resMap.get(String(a._id)) ?? null,
    })),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const { id } = await context.params;
  const body = await req.json();

  if (body.publishNow === true) {
    const subError = requireActiveSubscription(guard.ctx);
    if (subError) return subError;
  }

  const exam = await Examination.findOne({
    _id: id,
    organizationId: guard.ctx.organizationId,
  });
  if (!exam) {
    return NextResponse.json({ error: "Examination not found." }, { status: 404 });
  }

  const allowed = [
    "title",
    "description",
    "startTime",
    "endTime",
    "durationMinutes",
    "lateEntryAllowed",
    "lateEntryMinutes",
    "maxAttempts",
    "violationPolicy",
    "resultsPublished",
    "status",
  ] as const;

  for (const k of allowed) {
    if (body[k] !== undefined) {
      if (k === "startTime" || k === "endTime") exam.set(k, new Date(body[k]));
      else exam.set(k, body[k]);
    }
  }

  if (body.publishNow === true || (exam.status !== "DRAFT" && body.status === undefined)) {
    const now = new Date();
    if (now < exam.startTime) exam.status = "SCHEDULED";
    else if (now <= exam.endTime) exam.status = "LIVE";
    else exam.status = "COMPLETED";
  }

  await exam.save();

  await recordAuditLog({
    organizationId: guard.ctx.organizationId,
    actorUserId: guard.ctx.session.userId,
    actorRole: "ORG_ADMIN",
    action: "EXAMINATION_UPDATED",
    targetType: "Examination",
    targetId: String(exam._id),
    details: `policy=${exam.violationPolicy}, maxAttempts=${exam.maxAttempts}, resultsPublished=${exam.resultsPublished}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ examination: exam });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const { id } = await context.params;
  const updated = await Examination.findOneAndUpdate(
    { _id: id, organizationId: guard.ctx.organizationId },
    { $set: { status: "ARCHIVED" } },
    { new: true }
  );
  if (!updated) {
    return NextResponse.json({ error: "Examination not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
