import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantSession } from "@/lib/tenant";
import { Question, Subject } from "@/models";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

const subjectSchema = z.object({
  name: z.string().trim().min(1).max(80),
  code: z.string().trim().max(20).optional(),
  description: z.string().trim().max(300).optional(),
});

export async function GET() {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const subjects = await Subject.find({ organizationId: guard.ctx.organizationId })
    .sort({ name: 1 })
    .lean();

  const qCounts = await Question.aggregate([
    { $match: { organizationId: subjects[0]?.organizationId } },
    { $group: { _id: "$subjectId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(qCounts.map((c) => [String(c._id), c.count]));

  return NextResponse.json({
    subjects: subjects.map((s) => ({
      ...s,
      _id: String(s._id),
      questionCount: countMap.get(String(s._id)) ?? 0,
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const body = await req.json();
  const parsed = subjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid subject" },
      { status: 400 }
    );
  }

  const existing = await Subject.findOne({
    organizationId: guard.ctx.organizationId,
    name: { $regex: new RegExp(`^${parsed.data.name}$`, "i") },
  }).lean();
  if (existing) {
    return NextResponse.json(
      { error: `Subject "${parsed.data.name}" already exists in your organization.` },
      { status: 409 }
    );
  }

  const subject = await Subject.create({
    organizationId: guard.ctx.organizationId,
    name: parsed.data.name,
    code:
      parsed.data.code ||
      parsed.data.name
        .replace(/[^a-zA-Z0-9]/g, "")
        .slice(0, 6)
        .toUpperCase(),
    description: parsed.data.description,
  });

  return NextResponse.json({ subject }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing subject id." }, { status: 400 });
  }

  const deleted = await Subject.findOneAndDelete({
    _id: id,
    organizationId: guard.ctx.organizationId,
  });
  if (!deleted) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
