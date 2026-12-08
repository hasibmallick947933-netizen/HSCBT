import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth";
import { requireActiveSubscription, requireTenantSession } from "@/lib/tenant";
import {
  generateTemporaryPassword,
  generateUniqueStudentIds,
} from "@/lib/id-generator";
import {
  Batch,
  ClassModel,
  ExaminationAttempt,
  Student,
  Subject,
  User,
} from "@/models";
import {
  csrfForbiddenResponse,
  escapeRegex,
  getClientIp,
  verifyCsrfOrigin,
} from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

const createStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(6).max(128).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  classId: z.string().min(1),
  batchIds: z.array(z.string()).default([]),
  subjectIds: z.array(z.string()).default([]),
  phone: z.string().trim().max(20).optional(),
  guardianName: z.string().trim().max(120).optional(),
  guardianPhone: z.string().trim().max(20).optional(),
  remarks: z.string().trim().max(500).optional(),
});

export async function GET(req: NextRequest) {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;
  const { ctx } = guard;

  const sp = req.nextUrl.searchParams;
  const search = sp.get("search")?.trim();
  const classId = sp.get("classId");
  const batchId = sp.get("batchId");
  const subjectId = sp.get("subjectId");
  const status = sp.get("status");

  const query: Record<string, unknown> = { organizationId: ctx.organizationId };
  if (classId) query.classId = classId;
  if (batchId) query.batchIds = batchId;
  if (subjectId) query.subjectIds = subjectId;
  if (status === "active") query.isActive = true;
  if (status === "inactive") query.isActive = false;
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    query.$or = [{ fullName: rx }, { rollNumber: rx }];
  }

  const [students, totalCount] = await Promise.all([
    Student.find(query)
      .populate("userId", "username email isActive lastLoginAt")
      .populate("classId", "name")
      .populate("batchIds", "name code")
      .populate("subjectIds", "name code")
      .sort({ createdAt: -1 })
      .lean(),
    Student.countDocuments({ organizationId: ctx.organizationId }),
  ]);

  const userIds = students
    .map((s) => (s.userId as unknown as { _id?: string })?._id)
    .filter(Boolean);
  const attempts = await ExaminationAttempt.aggregate([
    { $match: { organizationId: students[0]?.organizationId, studentUserId: { $in: userIds } } },
    { $group: { _id: "$studentUserId", count: { $sum: 1 } } },
  ]);
  const attemptMap = new Map(attempts.map((a) => [String(a._id), a.count]));

  return NextResponse.json({
    organizationName: ctx.organizationName,
    organizationCode: ctx.organizationCode,
    capacity: {
      used: totalCount,
      max: ctx.maxStudentCapacity,
      remaining: Math.max(0, ctx.maxStudentCapacity - totalCount),
    },
    students: students.map((s) => {
      const u = s.userId as unknown as {
        _id?: string;
        username?: string;
        email?: string;
        isActive?: boolean;
      } | null;
      return {
        ...s,
        _id: String(s._id),
        userId: String(u?._id ?? ""),
        username: u?.username ?? "",
        email: u?.email ?? "",
        attemptCount: attemptMap.get(String(u?._id ?? "")) ?? 0,
      };
    }),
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
    const parsed = createStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid student data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const currentCount = await Student.countDocuments({
      organizationId: ctx.organizationId,
    });
    if (currentCount >= ctx.maxStudentCapacity) {
      return NextResponse.json(
        {
          error: `Student capacity reached (${currentCount}/${ctx.maxStudentCapacity}). Contact the Platform Owner to increase your capacity.`,
        },
        { status: 403 }
      );
    }

    const [cls, validBatches, validSubjects] = await Promise.all([
      ClassModel.findOne({ _id: d.classId, organizationId: ctx.organizationId })
        .select("_id name")
        .lean(),
      d.batchIds.length
        ? Batch.find({ _id: { $in: d.batchIds }, organizationId: ctx.organizationId })
            .select("_id name code")
            .lean()
        : Promise.resolve([]),
      d.subjectIds.length
        ? Subject.find({
            _id: { $in: d.subjectIds },
            organizationId: ctx.organizationId,
          })
            .select("_id")
            .lean()
        : Promise.resolve([]),
    ]);

    if (!cls) {
      return NextResponse.json(
        { error: "Selected class does not belong to your organization." },
        { status: 400 }
      );
    }

    const primaryBatchCode = validBatches[0]?.code || validBatches[0]?.name || "GEN";
    const { rollNumber, username } = await generateUniqueStudentIds({
      organizationId: ctx.organizationId,
      orgCode: ctx.organizationCode,
      instituteName: ctx.organizationName,
      className: cls.name,
      batchCodeOrName: primaryBatchCode,
      sequenceHint: currentCount + 1,
    });

    const tempPassword = d.password?.trim() || generateTemporaryPassword(10);

    const user = await User.create({
      username,
      permanentId: rollNumber,
      email: d.email ? d.email.toLowerCase() : undefined,
      passwordHash: await hashPassword(tempPassword),
      role: "STUDENT",
      organizationId: ctx.organizationId,
      fullName: d.fullName,
      isActive: true,
      mustChangePassword: true,
    });

    const student = await Student.create({
      organizationId: ctx.organizationId,
      userId: user._id,
      fullName: d.fullName,
      rollNumber,
      classId: cls._id,
      batchIds: validBatches.map((b) => b._id),
      subjectIds: validSubjects.map((s) => s._id),
      phone: d.phone,
      guardianName: d.guardianName,
      guardianPhone: d.guardianPhone,
      remarks: d.remarks,
      isActive: true,
    });

    await recordAuditLog({
      organizationId: ctx.organizationId,
      actorUserId: ctx.session.userId,
      actorRole: "ORG_ADMIN",
      action: "STUDENT_CREATED",
      targetType: "Student",
      targetId: String(student._id),
      details: `${student.fullName} (${rollNumber})`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      {
        student,
        studentId: rollNumber,
        username,
        temporaryPassword: tempPassword,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/org/students] error:", err);
    return NextResponse.json({ error: "Failed to create student." }, { status: 500 });
  }
}
