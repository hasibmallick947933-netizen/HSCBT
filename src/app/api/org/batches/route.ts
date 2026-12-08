import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantSession } from "@/lib/tenant";
import { Batch, ClassModel, Student } from "@/models";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

const batchSchema = z.object({
  classId: z.string(),
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().min(2).max(30),
  academicYear: z.string().trim().max(20).optional(),
  description: z.string().trim().max(400).optional(),
});

export async function GET(req: NextRequest) {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const classId = req.nextUrl.searchParams.get("classId");
  const filter: Record<string, unknown> = { organizationId: guard.ctx.organizationId };
  if (classId) filter.classId = classId;

  const batches = await Batch.find(filter)
    .populate("classId", "name")
    .sort({ createdAt: -1 })
    .lean();

  const counts = await Student.aggregate([
    { $match: { organizationId: batches[0]?.organizationId } },
    { $unwind: "$batchIds" },
    { $group: { _id: "$batchIds", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  return NextResponse.json({
    batches: batches.map((b) => ({
      ...b,
      _id: String(b._id),
      studentCount: countMap.get(String(b._id)) ?? 0,
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const body = await req.json();
  const parsed = batchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid batch payload" },
      { status: 400 }
    );
  }

  const cls = await ClassModel.findOne({
    _id: parsed.data.classId,
    organizationId: guard.ctx.organizationId,
  }).lean();
  if (!cls) {
    return NextResponse.json(
      { error: "Selected class does not belong to your organization." },
      { status: 404 }
    );
  }

  const code = parsed.data.code.toUpperCase();
  const dup = await Batch.findOne({
    organizationId: guard.ctx.organizationId,
    code,
  }).lean();
  if (dup) {
    return NextResponse.json(
      { error: `Batch code "${code}" already exists in your organization.` },
      { status: 409 }
    );
  }

  const batch = await Batch.create({
    organizationId: guard.ctx.organizationId,
    classId: cls._id,
    name: parsed.data.name,
    code,
    academicYear: parsed.data.academicYear || "2026-27",
    description: parsed.data.description,
  });

  return NextResponse.json({ batch }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing batch id." }, { status: 400 });

  const deleted = await Batch.findOneAndDelete({
    _id: id,
    organizationId: guard.ctx.organizationId,
  });
  if (!deleted) {
    return NextResponse.json({ error: "Batch not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
