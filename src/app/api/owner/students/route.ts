import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Student, User } from "@/models";
import { csrfForbiddenResponse, escapeRegex, getClientIp, verifyCsrfOrigin } from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  await connectDB();
  const orgId = req.nextUrl.searchParams.get("organizationId");
  const search = req.nextUrl.searchParams.get("search")?.trim();

  const query: Record<string, unknown> = {};
  if (orgId) query.organizationId = orgId;
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    query.$or = [{ fullName: rx }, { rollNumber: rx }];
  }

  const students = await Student.find(query)
    .populate("organizationId", "name orgCode type")
    .populate("classId", "name")
    .populate("userId", "username permanentId isActive")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  return NextResponse.json({
    students: students.map((s) => ({ ...s, _id: String(s._id) })),
  });
}

const patchOwnerStudentSchema = z.object({
  studentId: z.string().min(1),
  isActive: z.boolean(),
});

export async function PATCH(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = patchOwnerStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 }
    );
  }

  await connectDB();
  const student = await Student.findById(parsed.data.studentId);
  if (!student) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }

  student.isActive = parsed.data.isActive;
  await student.save();

  const user = await User.findById(student.userId);
  if (user) {
    user.isActive = parsed.data.isActive;
    if (!parsed.data.isActive) user.sessionVersion += 1;
    await user.save();
  }

  await recordAuditLog({
    organizationId: student.organizationId,
    actorUserId: auth.session.userId,
    actorRole: "PLATFORM_OWNER",
    action: parsed.data.isActive ? "STUDENT_ACTIVATED_BY_OWNER" : "STUDENT_SUSPENDED_BY_OWNER",
    targetType: "Student",
    targetId: String(student._id),
    details: `${student.fullName} (${student.rollNumber}) -> isActive=${parsed.data.isActive}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, isActive: student.isActive });
}
