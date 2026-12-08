import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantSession } from "@/lib/tenant";
import { Question, QuestionBank } from "@/models";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

const bankSchema = z.object({
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().max(500).optional(),
  subjectId: z.string().optional(),
  classId: z.string().optional(),
});

export async function GET() {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const banks = await QuestionBank.find({
    organizationId: guard.ctx.organizationId,
    isActive: true,
  })
    .populate("subjectId", "name")
    .populate("classId", "name")
    .sort({ createdAt: -1 })
    .lean();

  const counts = await Question.aggregate([
    { $match: { organizationId: banks[0]?.organizationId } },
    { $group: { _id: "$bankId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  return NextResponse.json({
    banks: banks.map((b) => ({
      ...b,
      _id: String(b._id),
      questionCount: countMap.get(String(b._id)) ?? 0,
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const body = await req.json();
  const parsed = bankSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid question bank payload" },
      { status: 400 }
    );
  }

  const bank = await QuestionBank.create({
    organizationId: guard.ctx.organizationId,
    name: parsed.data.name,
    description: parsed.data.description,
    subjectId: parsed.data.subjectId || undefined,
    classId: parsed.data.classId || undefined,
    createdBy: guard.ctx.session.userId,
  });

  return NextResponse.json({ bank }, { status: 201 });
}
