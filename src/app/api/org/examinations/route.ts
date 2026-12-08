import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscription, requireTenantSession } from "@/lib/tenant";
import {
  Batch,
  ClassModel,
  Examination,
  ExaminationAssignment,
  ExaminationAttempt,
  Question,
  Subject,
} from "@/models";
import { evaluateExamWindow } from "@/lib/exam-time";
import { csrfForbiddenResponse, getClientIp, verifyCsrfOrigin } from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

const sectionSchema = z.object({
  name: z.string().trim().min(1),
  subjectId: z.string().min(1),
  questionIds: z.array(z.string()).default([]),
  defaultPositiveMarks: z.number().default(4),
  defaultNegativeMarks: z.number().default(1),
  defaultUnansweredMarks: z.number().default(0),
  questionOverrides: z
    .array(
      z.object({
        questionId: z.string(),
        positiveMarks: z.number(),
        negativeMarks: z.number(),
        unansweredMarks: z.number(),
      })
    )
    .default([]),
});

const createExamSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(1500).optional(),
  instructions: z.string().trim().max(3000).optional(),
  examCategory: z.string().trim().default("Assessment"),
  templateType: z
    .enum(["NEET", "JEE_MAIN", "JEE_ADVANCED", "CUSTOM"])
    .default("CUSTOM"),
  classIds: z.array(z.string()).default([]),
  batchIds: z.array(z.string()).default([]),
  assignAllOrgStudents: z.boolean().default(false),
  sections: z.array(sectionSchema).min(1),
  startTime: z.string(),
  endTime: z.string(),
  durationMinutes: z.number().min(1).max(600),
  lateEntryAllowed: z.boolean().default(true),
  lateEntryMinutes: z.number().min(0).default(15),
  maxAttempts: z.number().min(0).default(1),
  violationPolicy: z
    .enum(["SUBMIT_AFTER_1", "SUBMIT_AFTER_2", "SUBMIT_AFTER_3", "WARNING_ONLY"])
    .default("SUBMIT_AFTER_1"),
  resultsPublished: z.boolean().default(false),
  shuffleQuestions: z.boolean().default(false),
  publishNow: z.boolean().default(true),
});

export async function GET() {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const orgId = guard.ctx.organizationId;
  const now = new Date();
  const exams = await Examination.find({
    organizationId: orgId,
    status: { $ne: "ARCHIVED" },
  })
    .populate("classIds", "name")
    .populate("batchIds", "name code")
    .populate("subjectIds", "name")
    .sort({ startTime: -1 })
    .lean();

  const examIds = exams.map((e) => e._id);
  const attempts = await ExaminationAttempt.aggregate([
    { $match: { organizationId: exams[0]?.organizationId, examinationId: { $in: examIds } } },
    { $group: { _id: "$examinationId", count: { $sum: 1 } } },
  ]);
  const attMap = new Map(attempts.map((a) => [String(a._id), a.count]));

  return NextResponse.json({
    serverNow: now.toISOString(),
    examinations: exams.map((ex) => ({
      ...ex,
      _id: String(ex._id),
      windowState: evaluateExamWindow(ex, now).state,
      attemptCount: attMap.get(String(ex._id)) ?? 0,
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;
  const { ctx } = guard;

  const subError = requireActiveSubscription(ctx);
  if (subError) return subError;

  try {
    const body = await req.json();
    const parsed = createExamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid examination payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const start = new Date(d.startTime);
    const end = new Date(d.endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      return NextResponse.json(
        { error: "Examination end time must be after start time." },
        { status: 400 }
      );
    }

    if (!d.assignAllOrgStudents && d.classIds.length === 0 && d.batchIds.length === 0) {
      return NextResponse.json(
        { error: "Select at least one class, batch, or All Students." },
        { status: 400 }
      );
    }

    // Verify all classes, batches, subjects, and questions belong strictly to ctx.organizationId
    const [validClasses, validBatches, validSubjects] = await Promise.all([
      d.classIds.length
        ? ClassModel.find({ _id: { $in: d.classIds }, organizationId: ctx.organizationId })
            .select("_id")
            .lean()
        : Promise.resolve([]),
      d.batchIds.length
        ? Batch.find({ _id: { $in: d.batchIds }, organizationId: ctx.organizationId })
            .select("_id")
            .lean()
        : Promise.resolve([]),
      Subject.find({
        _id: { $in: d.sections.map((s) => s.subjectId) },
        organizationId: ctx.organizationId,
      }).lean(),
    ]);

    const subjMap = new Map(validSubjects.map((s) => [String(s._id), s]));
    const allQIds = d.sections.flatMap((s) => s.questionIds);
    const validQuestions = allQIds.length
      ? await Question.find({
          _id: { $in: allQIds },
          organizationId: ctx.organizationId,
        })
          .select("_id")
          .lean()
      : [];
    const validQSet = new Set(validQuestions.map((q) => String(q._id)));

    const builtSections = [];
    let totalQuestions = 0;
    let totalMarks = 0;
    const subjectIdSet = new Set<string>();

    for (const sec of d.sections) {
      const subj = subjMap.get(sec.subjectId);
      if (!subj) {
        return NextResponse.json(
          { error: "Section references a subject not in your organization." },
          { status: 400 }
        );
      }
      subjectIdSet.add(String(subj._id));
      const cleanQIds = sec.questionIds.filter((qId) => validQSet.has(qId));
      totalQuestions += cleanQIds.length;
      const overrideMap = new Map(
        sec.questionOverrides.map((o) => [o.questionId, o])
      );
      for (const qId of cleanQIds) {
        const ov = overrideMap.get(qId);
        totalMarks += ov ? ov.positiveMarks : sec.defaultPositiveMarks;
      }

      builtSections.push({
        name: sec.name,
        subjectId: subj._id,
        subjectName: subj.name,
        questionIds: cleanQIds,
        defaultPositiveMarks: sec.defaultPositiveMarks,
        defaultNegativeMarks: sec.defaultNegativeMarks,
        defaultUnansweredMarks: sec.defaultUnansweredMarks,
        questionOverrides: sec.questionOverrides,
      });
    }

    if (d.publishNow && totalQuestions === 0) {
      return NextResponse.json(
        { error: "Cannot publish an examination with 0 questions." },
        { status: 400 }
      );
    }

    const now = new Date();
    let initialStatus: "DRAFT" | "SCHEDULED" | "LIVE" | "COMPLETED" = "DRAFT";
    if (d.publishNow) {
      if (now < start) initialStatus = "SCHEDULED";
      else if (now <= end) initialStatus = "LIVE";
      else initialStatus = "COMPLETED";
    }

    const exam = await Examination.create({
      organizationId: ctx.organizationId,
      title: d.title,
      description: d.description,
      instructions: d.instructions,
      examCategory: d.examCategory,
      templateType: d.templateType,
      classIds: validClasses.map((c) => c._id),
      batchIds: validBatches.map((b) => b._id),
      subjectIds: Array.from(subjectIdSet),
      sections: builtSections,
      totalQuestions,
      totalMarks,
      startTime: start,
      endTime: end,
      durationMinutes: d.durationMinutes,
      lateEntryAllowed: d.lateEntryAllowed,
      lateEntryMinutes: d.lateEntryMinutes,
      maxAttempts: d.maxAttempts,
      violationPolicy: d.violationPolicy,
      resultsPublished: d.resultsPublished,
      shuffleQuestions: d.shuffleQuestions,
      status: initialStatus,
      createdBy: ctx.session.userId,
    });

    await ExaminationAssignment.create({
      organizationId: ctx.organizationId,
      examinationId: exam._id,
      classIds: validClasses.map((c) => c._id),
      batchIds: validBatches.map((b) => b._id),
      assignAllOrgStudents: d.assignAllOrgStudents,
    });

    await recordAuditLog({
      organizationId: ctx.organizationId,
      actorUserId: ctx.session.userId,
      actorRole: "ORG_ADMIN",
      action: "EXAMINATION_CREATED",
      targetType: "Examination",
      targetId: String(exam._id),
      details: `${exam.title} (${totalQuestions} Qs, policy=${exam.violationPolicy})`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ examination: exam }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/org/examinations] error:", err);
    return NextResponse.json(
      { error: "Failed to create examination." },
      { status: 500 }
    );
  }
}
