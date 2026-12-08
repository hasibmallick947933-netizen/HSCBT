import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { hashPassword } from "@/lib/auth";
import { requireActiveSubscription, requireTenantSession } from "@/lib/tenant";
import {
  generateTemporaryPassword,
  generateUniqueStudentIds,
} from "@/lib/id-generator";
import { Batch, ClassModel, Student, Subject, User } from "@/models";
import { csrfForbiddenResponse, getClientIp, verifyCsrfOrigin } from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;
  const { ctx } = guard;

  const subError = requireActiveSubscription(ctx);
  if (subError) return subError;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Upload a CSV or Excel (.xlsx/.xls) file." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const firstSheet = workbook.SheetNames[0];
    if (!firstSheet) {
      return NextResponse.json({ error: "Empty workbook." }, { status: 400 });
    }

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[firstSheet],
      { defval: "" }
    );
    if (!rows.length) {
      return NextResponse.json({ error: "No rows found in file." }, { status: 400 });
    }

    const [classes, batches, subjects, existingCount] = await Promise.all([
      ClassModel.find({ organizationId: ctx.organizationId }).lean(),
      Batch.find({ organizationId: ctx.organizationId }).lean(),
      Subject.find({ organizationId: ctx.organizationId }).lean(),
      Student.countDocuments({ organizationId: ctx.organizationId }),
    ]);

    const classByName = new Map(classes.map((c) => [c.name.toLowerCase(), c]));
    const batchByCode = new Map(batches.map((b) => [b.code.toUpperCase(), b]));
    const allSubjectIds = subjects.map((s) => s._id);

    let remainingCap = Math.max(0, ctx.maxStudentCapacity - existingCount);
    let createdCount = 0;
    const errors: { row: number; reason: string }[] = [];
    const createdCredentials: {
      fullName: string;
      studentId: string;
      temporaryPassword: string;
    }[] = [];

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      if (remainingCap <= 0) {
        errors.push({
          row: rowNum,
          reason: `Organization capacity (${ctx.maxStudentCapacity}) reached.`,
        });
        continue;
      }

      const r = rows[i];
      const getField = (aliases: string[]) => {
        for (const key of Object.keys(r)) {
          const clean = key.toLowerCase().replace(/[^a-z0-9]/g, "");
          if (aliases.includes(clean)) return String(r[key] ?? "").trim();
        }
        return "";
      };

      const fullName = getField(["fullname", "name", "studentname"]);
      const password = getField(["password", "pass"]) || generateTemporaryPassword(10);
      const className = getField(["class", "classname"]);
      const batchCode = getField(["batchcode", "batch"]).toUpperCase();
      const phone = getField(["phone", "mobile", "contact"]);
      const email = getField(["email"]);

      if (!fullName) {
        errors.push({ row: rowNum, reason: "Missing fullName." });
        continue;
      }

      const classDoc = classByName.get(className.toLowerCase()) ?? classes[0];
      if (!classDoc) {
        errors.push({
          row: rowNum,
          reason: `Class "${className}" not found in organization.`,
        });
        continue;
      }

      const batchDoc = batchCode ? batchByCode.get(batchCode) : undefined;
      const batchIds = batchDoc ? [batchDoc._id] : [];

      // Always generate platform-wide unique permanent Student ID
      const autoIds = await generateUniqueStudentIds({
        organizationId: ctx.organizationId,
        orgCode: ctx.organizationCode,
        instituteName: ctx.organizationName,
        className: classDoc.name,
        batchCodeOrName: batchDoc?.code || batchDoc?.name || batchCode || "GEN",
        sequenceHint: existingCount + createdCount + 1,
      });
      const rollNumber = autoIds.rollNumber;
      const username = autoIds.username;

      const user = await User.create({
        username,
        permanentId: rollNumber,
        email: email ? email.toLowerCase() : undefined,
        passwordHash: await hashPassword(password),
        role: "STUDENT",
        organizationId: ctx.organizationId,
        fullName,
        isActive: true,
        mustChangePassword: true,
      });

      await Student.create({
        organizationId: ctx.organizationId,
        userId: user._id,
        fullName,
        rollNumber,
        classId: classDoc._id,
        batchIds,
        subjectIds: allSubjectIds,
        phone: phone || undefined,
      });

      createdCredentials.push({
        fullName,
        studentId: rollNumber,
        temporaryPassword: password,
      });
      createdCount += 1;
      remainingCap -= 1;
    }

    await recordAuditLog({
      organizationId: ctx.organizationId,
      actorUserId: ctx.session.userId,
      actorRole: "ORG_ADMIN",
      action: "STUDENTS_BULK_IMPORTED",
      targetType: "Student",
      details: `Imported ${createdCount}, skipped ${errors.length}`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({
      createdCount,
      skippedCount: errors.length,
      errors: errors.slice(0, 50),
      createdCredentials: createdCredentials.slice(0, 100),
    });
  } catch (err) {
    console.error("[POST /api/org/students/bulk] error:", err);
    return NextResponse.json({ error: "Bulk import failed." }, { status: 500 });
  }
}
