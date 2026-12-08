import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth";
import { requireTenantSession } from "@/lib/tenant";
import {
  Batch,
  ClassModel,
  ExaminationAttempt,
  ExaminationResult,
  Student,
  Subject,
  User,
  ViolationLog,
} from "@/models";
import { csrfForbiddenResponse, getClientIp, verifyCsrfOrigin } from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";
import { generateTemporaryPassword } from "@/lib/id-generator";

const patchStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  classId: z.string().optional(),
  batchIds: z.array(z.string()).optional(),
  subjectIds: z.array(z.string()).optional(),
  phone: z.string().trim().max(20).optional(),
  guardianName: z.string().trim().max(120).optional(),
  guardianPhone: z.string().trim().max(20).optional(),
  remarks: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(6).max(128).optional(),
  generateTempPassword: z.boolean().optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const { id } = await context.params;
  const student = await Student.findOne({
    _id: id,
    organizationId: guard.ctx.organizationId,
  })
    .populate("userId", "username email isActive lastLoginAt")
    .populate("classId", "name")
    .populate("batchIds", "name code")
    .populate("subjectIds", "name code")
    .lean();

  if (!student) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }

  const [attempts, results, violations] = await Promise.all([
    ExaminationAttempt.find({
      studentId: student._id,
      organizationId: guard.ctx.organizationId,
    })
      .populate("examinationId", "title startTime endTime")
      .sort({ startedAt: -1 })
      .lean(),
    ExaminationResult.find({
      studentId: student._id,
      organizationId: guard.ctx.organizationId,
    }).lean(),
    ViolationLog.find({
      studentId: student._id,
      organizationId: guard.ctx.organizationId,
    })
      .sort({ eventTimestamp: -1 })
      .limit(50)
      .lean(),
  ]);

  const resMap = new Map(results.map((r) => [String(r.attemptId), r]));
  const history = attempts.map((a) => {
    const r = resMap.get(String(a._id));
    return {
      ...a,
      _id: String(a._id),
      result: r
        ? {
            totalScore: r.totalScore,
            maxScore: r.maxScore,
            percentage: r.percentage,
            accuracy: r.accuracy,
          }
        : null,
    };
  });

  return NextResponse.json({ student, history, violations });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;
  const { ctx } = guard;

  const { id } = await context.params;
  const body = await req.json();
  if (body && body.rollNumber !== undefined && body.rollNumber !== "") {
    const existingCheck = await Student.findOne({
      _id: id,
      organizationId: ctx.organizationId,
    })
      .select("rollNumber")
      .lean();
    if (
      existingCheck &&
      String(body.rollNumber).trim().toUpperCase() !== existingCheck.rollNumber
    ) {
      return NextResponse.json(
        { error: "Student ID is permanent and cannot be modified." },
        { status: 400 }
      );
    }
  }
  const parsed = patchStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 }
    );
  }

  const student = await Student.findOne({
    _id: id,
    organizationId: ctx.organizationId,
  });
  if (!student) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }

  const user = await User.findOne({
    _id: student.userId,
    organizationId: ctx.organizationId,
  });
  if (!user) {
    return NextResponse.json({ error: "Linked user not found." }, { status: 404 });
  }

  const d = parsed.data;
  let temporaryPassword: string | undefined;
  if (d.fullName !== undefined) {
    student.fullName = d.fullName;
    user.fullName = d.fullName;
  }
  if (d.email !== undefined) user.email = d.email ? d.email.toLowerCase() : undefined;
  if (d.isActive !== undefined) {
    student.isActive = d.isActive;
    user.isActive = d.isActive;
    if (!d.isActive) user.sessionVersion += 1;
  }
  if (d.newPassword || d.generateTempPassword) {
    const nextPass = d.newPassword || generateTemporaryPassword(10);
    user.passwordHash = await hashPassword(nextPass);
    user.mustChangePassword = true;
    user.sessionVersion += 1;
    temporaryPassword = nextPass;
  }
  if (d.classId) {
    const cls = await ClassModel.findOne({
      _id: d.classId,
      organizationId: ctx.organizationId,
    }).lean();
    if (cls) student.classId = cls._id;
  }
  if (d.batchIds) {
    const batches = await Batch.find({
      _id: { $in: d.batchIds },
      organizationId: ctx.organizationId,
    })
      .select("_id")
      .lean();
    student.batchIds = batches.map((b) => b._id);
  }
  if (d.subjectIds) {
    const subjects = await Subject.find({
      _id: { $in: d.subjectIds },
      organizationId: ctx.organizationId,
    })
      .select("_id")
      .lean();
    student.subjectIds = subjects.map((s) => s._id);
  }
  if (d.phone !== undefined) student.phone = d.phone;
  if (d.guardianName !== undefined) student.guardianName = d.guardianName;
  if (d.guardianPhone !== undefined) student.guardianPhone = d.guardianPhone;
  if (d.remarks !== undefined) student.remarks = d.remarks;

  await Promise.all([student.save(), user.save()]);

  await recordAuditLog({
    organizationId: ctx.organizationId,
    actorUserId: ctx.session.userId,
    actorRole: "ORG_ADMIN",
    action: temporaryPassword ? "STUDENT_PASSWORD_RESET" : "STUDENT_UPDATED",
    targetType: "Student",
    targetId: String(student._id),
    details: `${student.fullName} (${student.rollNumber})`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({
    ok: true,
    studentId: student.rollNumber,
    temporaryPassword,
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const { id } = await context.params;
  const student = await Student.findOneAndDelete({
    _id: id,
    organizationId: guard.ctx.organizationId,
  });
  if (!student) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }
  await User.deleteOne({
    _id: student.userId,
    organizationId: guard.ctx.organizationId,
  });
  return NextResponse.json({ ok: true });
}
