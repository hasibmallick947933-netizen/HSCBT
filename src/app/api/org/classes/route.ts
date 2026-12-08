import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantSession } from "@/lib/tenant";
import { ClassModel, Student } from "@/models";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

const classSchema = z.object({
  name: z.string().trim().min(1).max(80),
  order: z.number().int().optional(),
  description: z.string().trim().max(300).optional(),
});

export async function GET() {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const classes = await ClassModel.find({ organizationId: guard.ctx.organizationId })
    .sort({ order: 1, name: 1 })
    .lean();

  const counts = await Student.aggregate([
    { $match: { organizationId: classes[0]?.organizationId } },
    { $group: { _id: "$classId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  return NextResponse.json({
    classes: classes.map((c) => ({
      ...c,
      _id: String(c._id),
      studentCount: countMap.get(String(c._id)) ?? 0,
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const body = await req.json();
  const parsed = classSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid class name" },
      { status: 400 }
    );
  }

  const existing = await ClassModel.findOne({
    organizationId: guard.ctx.organizationId,
    name: { $regex: new RegExp(`^${parsed.data.name}$`, "i") },
  }).lean();
  if (existing) {
    return NextResponse.json(
      { error: `Class "${parsed.data.name}" already exists.` },
      { status: 409 }
    );
  }

  const created = await ClassModel.create({
    organizationId: guard.ctx.organizationId,
    name: parsed.data.name,
    order: parsed.data.order ?? 0,
    description: parsed.data.description,
  });

  return NextResponse.json({ classItem: created }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing class id." }, { status: 400 });
  }

  const deleted = await ClassModel.findOneAndDelete({
    _id: id,
    organizationId: guard.ctx.organizationId,
  });
  if (!deleted) {
    return NextResponse.json({ error: "Class not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
