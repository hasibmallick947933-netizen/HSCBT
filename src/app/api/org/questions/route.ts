import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveSubscription, requireTenantSession } from "@/lib/tenant";
import { ClassModel, Question, QuestionBank, Subject } from "@/models";
import {
  csrfForbiddenResponse,
  escapeRegex,
  getClientIp,
  sanitizeHtmlContent,
  verifyCsrfOrigin,
} from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

const optionSchema = z.object({
  key: z.string().trim().min(1).max(8),
  text: z.string().trim().min(1),
  imageUrl: z.string().trim().optional(),
});

const questionSchema = z.object({
  bankId: z.string().optional(),
  subjectId: z.string().optional().default(""),
  classId: z.string().optional(),
  chapter: z.string().trim().max(150).optional().default(""),
  difficulty: z.enum(["Easy", "Medium", "Hard"]).default("Medium"),
  type: z.enum(["SINGLE_MCQ", "MULTI_MCQ", "NUMERICAL"]),
  prompt: z.string().trim().min(2),
  imageUrl: z.string().trim().optional(),
  options: z.array(optionSchema).default([]),
  correctOptions: z.array(z.string().trim()).default([]),
  numericalAnswer: z
    .object({
      value: z.number(),
      tolerance: z.number().min(0).default(0.01),
    })
    .optional(),
  explanation: z.string().optional().default(""),
  positiveMarks: z.number().min(0).default(4),
  negativeMarks: z.number().min(0).default(1),
  unansweredMarks: z.number().default(0),
  sourceType: z.enum(["MANUAL", "OCR_REVIEWED"]).default("MANUAL"),
  sourceFileId: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const sp = req.nextUrl.searchParams;
  const query: Record<string, unknown> = {
    organizationId: guard.ctx.organizationId,
  };

  if (sp.get("subjectId")) query.subjectId = sp.get("subjectId");
  if (sp.get("classId")) query.classId = sp.get("classId");
  if (sp.get("difficulty")) query.difficulty = sp.get("difficulty");
  if (sp.get("type")) query.type = sp.get("type");
  if (sp.get("bankId")) query.bankId = sp.get("bankId");
  if (sp.get("chapter")) {
    query.chapter = new RegExp(escapeRegex(sp.get("chapter")!.trim()), "i");
  }
  if (sp.get("search")?.trim()) {
    const rx = new RegExp(escapeRegex(sp.get("search")!.trim()), "i");
    query.$or = [{ prompt: rx }, { chapter: rx }, { subjectName: rx }];
  }

  const questions = await Question.find(query)
    .populate("bankId", "name")
    .sort({ createdAt: -1 })
    .limit(300)
    .lean();

  return NextResponse.json({
    questions: questions.map((q) => ({ ...q, _id: String(q._id) })),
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
    const items = Array.isArray(body.questions) ? body.questions : [body];
    const created = [];

    for (const raw of items) {
      const parsed = questionSchema.safeParse(raw);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid question payload" },
          { status: 400 }
        );
      }
      const d = parsed.data;

      if (d.type !== "NUMERICAL") {
        if (d.options.length < 2) {
          return NextResponse.json(
            { error: "MCQ questions require at least 2 options." },
            { status: 400 }
          );
        }
        if (d.correctOptions.length === 0) {
          return NextResponse.json(
            { error: "Select at least one correct option." },
            { status: 400 }
          );
        }
      } else if (!d.numericalAnswer || Number.isNaN(d.numericalAnswer.value)) {
        return NextResponse.json(
          { error: "Numerical questions require a valid numerical answer." },
          { status: 400 }
        );
      }

      let validSubjectId: unknown = undefined;
      let subjectName = "General";
      if (d.subjectId?.trim()) {
        const subject = await Subject.findOne({
          _id: d.subjectId.trim(),
          organizationId: ctx.organizationId,
        }).lean();
        if (!subject) {
          return NextResponse.json(
            { error: "Subject does not belong to your organization." },
            { status: 400 }
          );
        }
        validSubjectId = subject._id;
        subjectName = subject.name;
      }

      let className: string | undefined;
      let validClassId: string | undefined;
      if (d.classId) {
        const cls = await ClassModel.findOne({
          _id: d.classId,
          organizationId: ctx.organizationId,
        }).lean();
        if (cls) {
          validClassId = String(cls._id);
          className = cls.name;
        }
      }

      let validBankId = d.bankId || undefined;
      if (validBankId) {
        const bank = await QuestionBank.findOne({
          _id: validBankId,
          organizationId: ctx.organizationId,
        })
          .select("_id")
          .lean();
        if (!bank) validBankId = undefined;
      }

      const qDoc = await Question.create({
        organizationId: ctx.organizationId,
        bankId: validBankId,
        subjectId: validSubjectId,
        subjectName,
        classId: validClassId,
        className,
        chapter: d.chapter?.trim() || "",
        difficulty: d.difficulty,
        type: d.type,
        prompt: sanitizeHtmlContent(d.prompt),
        imageUrl: d.imageUrl || undefined,
        options: d.options.map((o) => ({
          ...o,
          text: sanitizeHtmlContent(o.text),
        })),
        correctOptions: d.correctOptions,
        numericalAnswer: d.numericalAnswer,
        explanation: d.explanation ? sanitizeHtmlContent(d.explanation) : "",
        positiveMarks: d.positiveMarks,
        negativeMarks: d.negativeMarks,
        unansweredMarks: d.unansweredMarks,
        sourceType: d.sourceType,
        sourceFileId: d.sourceFileId || undefined,
        isVerified: true,
        createdBy: ctx.session.userId,
      });

      created.push(qDoc);
    }

    await recordAuditLog({
      organizationId: ctx.organizationId,
      actorUserId: ctx.session.userId,
      actorRole: "ORG_ADMIN",
      action: "QUESTION_CREATED",
      targetType: "Question",
      details: `Added ${created.length} question(s) to private bank`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      {
        question: created.length === 1 ? created[0] : undefined,
        questions: created,
        count: created.length,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/org/questions] error:", err);
    return NextResponse.json({ error: "Failed to save question." }, { status: 500 });
  }
}
