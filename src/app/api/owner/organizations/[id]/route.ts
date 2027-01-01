import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, requireRole } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import {
  Organization,
  OrganizationSetting,
  User,
  Student,
  Subject,
  ClassModel,
  Examination,
  PaymentRecord,
} from "@/models";
import { csrfForbiddenResponse, getClientIp, verifyCsrfOrigin } from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";
import {
  generatePermanentAdminId,
  generateTemporaryPassword,
} from "@/lib/id-generator";
import {
  addDays,
  computeSubscriptionSnapshot,
  getSubscriptionTier,
  SUBSCRIPTION_PERIOD_DAYS,
  SUBSCRIPTION_PLAN_ID_REGEX,
} from "@/lib/subscription";

const patchOrgSchema = z.object({
  action: z
    .enum(["APPROVE_REGISTRATION", "REJECT_REGISTRATION", "UPDATE"])
    .optional(),
  name: z.string().trim().min(2).max(160).optional(),
  logoUrl: z.string().trim().optional(),
  ownerName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().min(6).max(30).optional(),
  address: z.string().trim().max(400).optional(),
  teachingExperience: z.string().trim().max(120).optional(),
  maxStudentCapacity: z.number().int().min(1).max(100000).optional(),
  planId: z
    .string()
    .regex(SUBSCRIPTION_PLAN_ID_REGEX, "Invalid subscription plan.")
    .optional(),
  subscriptionAmountInr: z.number().int().min(0).max(500000).optional(),
  status: z.enum(["ACTIVE", "DEACTIVATED", "SUSPENDED", "PENDING"]).optional(),
  paymentStatus: z.enum(["PAID", "UNPAID", "TRIAL"]).optional(),
  durationMonths: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  subscriptionStatus: z
    .enum(["ACTIVE", "EXPIRED", "PENDING_PAYMENT", "PENDING_APPROVAL", "CANCELLED"])
    .optional(),
  extendDays: z.number().int().min(1).max(365).optional(),
  planPlaceholder: z.string().trim().max(120).optional(),
  paymentReference: z.string().trim().max(120).optional(),
  rejectionReason: z.string().trim().max(400).optional(),
  resetAdminPassword: z.string().min(6).max(128).optional(),
  generateTempPassword: z.boolean().optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  await connectDB();

  const org = await Organization.findById(id)
    .populate("adminUserId", "username fullName email isActive lastLoginAt")
    .lean();

  if (!org) {
    return NextResponse.json({ error: "Organization not found." }, { status: 404 });
  }

  const [studentCount, subjectCount, classCount, exams, payments] = await Promise.all([
    Student.countDocuments({ organizationId: id }),
    Subject.countDocuments({ organizationId: id }),
    ClassModel.countDocuments({ organizationId: id }),
    Examination.find({ organizationId: id, status: { $ne: "ARCHIVED" } })
      .select("title status startTime endTime totalQuestions")
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    PaymentRecord.find({ organizationId: id }).sort({ recordedAt: -1 }).limit(10).lean(),
  ]);

  return NextResponse.json({
    organization: {
      ...org,
      _id: String(org._id),
      studentCount,
      subjectCount,
      classCount,
      subscription: computeSubscriptionSnapshot(org),
    },
    exams,
    payments,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const body = await req.json();
  const parsed = patchOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
      { status: 400 }
    );
  }

  await connectDB();
  const org = await Organization.findById(id);
  if (!org) {
    return NextResponse.json({ error: "Organization not found." }, { status: 404 });
  }

  const d = parsed.data;
  const now = new Date();
  const prevPaymentStatus = org.paymentStatus;
  let generatedCredentials: { adminId: string; temporaryPassword: string } | undefined;

  if (d.name !== undefined) org.name = d.name;
  if (d.logoUrl !== undefined) org.logoUrl = d.logoUrl || undefined;
  if (d.ownerName !== undefined) org.ownerName = d.ownerName;
  if (d.email !== undefined) org.email = d.email.toLowerCase();
  if (d.phone !== undefined) org.phone = d.phone;
  if (d.address !== undefined) org.address = d.address;
  if (d.teachingExperience !== undefined) org.teachingExperience = d.teachingExperience;
  if (d.maxStudentCapacity !== undefined) org.maxStudentCapacity = d.maxStudentCapacity;
  if (d.planId) {
    const tier = getSubscriptionTier(d.planId, d.maxStudentCapacity ?? org.maxStudentCapacity);
    org.subscriptionPlan = tier.id;
    org.subscriptionAmountInr = d.subscriptionAmountInr ?? tier.amountInr;
    if (d.planPlaceholder === undefined) {
      org.planPlaceholder = tier.name;
    }
  } else if (d.subscriptionAmountInr !== undefined) {
    org.subscriptionAmountInr = d.subscriptionAmountInr;
  }
  if (d.status !== undefined) org.status = d.status;
  if (d.paymentStatus !== undefined) org.paymentStatus = d.paymentStatus;
  if (d.subscriptionStatus !== undefined) {
    org.subscriptionStatus = d.subscriptionStatus;
  } else if (
    (d.paymentStatus !== undefined || d.durationMonths !== undefined) &&
    d.action !== "REJECT_REGISTRATION"
  ) {
    if (org.paymentStatus === "PAID" || org.paymentStatus === "TRIAL") {
      org.subscriptionStatus =
        org.status === "PENDING" && !org.adminUserId ? "PENDING_APPROVAL" : "ACTIVE";
      if (d.durationMonths !== undefined && org.paymentStatus === "PAID") {
        org.subscriptionStartDate = now;
        org.subscriptionExpiryDate = addDays(now, d.durationMonths * 30);
      } else {
        if (!org.subscriptionStartDate) org.subscriptionStartDate = now;
        if (
          !org.subscriptionExpiryDate ||
          org.subscriptionExpiryDate <= now ||
          (d.paymentStatus === "PAID" && prevPaymentStatus !== "PAID")
        ) {
          const tier = getSubscriptionTier(
            d.planId ?? org.subscriptionPlan,
            org.maxStudentCapacity
          );
          org.subscriptionExpiryDate = addDays(
            now,
            tier.durationDays || SUBSCRIPTION_PERIOD_DAYS
          );
        }
      }
    } else if (org.paymentStatus === "UNPAID") {
      org.subscriptionStatus = org.status === "PENDING" ? "PENDING_PAYMENT" : "EXPIRED";
    }
  }
  if (d.planPlaceholder !== undefined) org.planPlaceholder = d.planPlaceholder;
  if (d.paymentReference !== undefined) org.paymentReference = d.paymentReference;
  if (d.rejectionReason !== undefined) org.rejectionReason = d.rejectionReason;

  if (d.action === "REJECT_REGISTRATION") {
    org.status = "DEACTIVATED";
    org.subscriptionStatus = "CANCELLED";
  }

  const shouldApprove =
    d.action === "APPROVE_REGISTRATION" ||
    (org.status === "ACTIVE" && !org.adminUserId);

  if (shouldApprove) {
    org.status = "ACTIVE";
    org.approvedAt = org.approvedAt ?? now;
    org.approvedBy = org.approvedBy ?? (auth.session.userId as unknown as typeof org.approvedBy);

    if (org.paymentStatus === "PAID") {
      org.subscriptionStatus = "ACTIVE";
      if (!org.subscriptionStartDate) org.subscriptionStartDate = now;
      if (!org.subscriptionExpiryDate || org.subscriptionExpiryDate <= now) {
        org.subscriptionExpiryDate = addDays(now, SUBSCRIPTION_PERIOD_DAYS);
      }
    }

    if (!org.adminUserId) {
      const { adminId, username } = await generatePermanentAdminId({
        type: org.type,
        instituteName: org.name,
        orgCode: org.orgCode,
      });
      const tempPassword = generateTemporaryPassword(10);
      const adminUser = await User.create({
        username,
        permanentId: adminId,
        email: org.email,
        passwordHash: await hashPassword(tempPassword),
        role: "ORG_ADMIN",
        organizationId: org._id,
        fullName: org.ownerName,
        isActive: true,
        mustChangePassword: true,
      });
      org.adminCode = adminId;
      org.adminUserId = adminUser._id;
      generatedCredentials = { adminId, temporaryPassword: tempPassword };

      // Provision initial configured classes & subjects from registration
      const [existingSubs, existingCls] = await Promise.all([
        Subject.countDocuments({ organizationId: org._id }),
        ClassModel.countDocuments({ organizationId: org._id }),
      ]);
      if (existingSubs === 0 && org.subjectsTaught?.length) {
        await Subject.insertMany(
          org.subjectsTaught.map((name) => ({
            organizationId: org._id,
            name,
            code: name.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "SUB",
          }))
        );
      }
      if (existingCls === 0 && org.classesTaught?.length) {
        await ClassModel.insertMany(
          org.classesTaught.map((name, idx) => ({
            organizationId: org._id,
            name,
            order: idx + 1,
          }))
        );
      }
      await OrganizationSetting.findOneAndUpdate(
        { organizationId: org._id },
        {
          $setOnInsert: {
            organizationId: org._id,
            defaultStrictTabPolicy: true,
            defaultViolationPolicy: "SUBMIT_AFTER_1",
          },
          $set: {
            onboardingCompleted:
              (org.subjectsTaught?.length ?? 0) > 0 &&
              (org.classesTaught?.length ?? 0) > 0,
          },
        },
        { upsert: true }
      );
    }
  }

  if (d.extendDays) {
    const base =
      org.subscriptionExpiryDate && org.subscriptionExpiryDate > now
        ? org.subscriptionExpiryDate
        : now;
    if (!org.subscriptionStartDate) org.subscriptionStartDate = now;
    org.subscriptionExpiryDate = addDays(base, d.extendDays);
    org.subscriptionStatus = "ACTIVE";
    org.paymentStatus = "PAID";
  }

  await org.save();

  if (org.adminUserId && !generatedCredentials) {
    const adminUser = await User.findById(org.adminUserId);
    if (adminUser) {
      if (d.status !== undefined || d.action === "REJECT_REGISTRATION") {
        adminUser.isActive = org.status === "ACTIVE";
        if (org.status !== "ACTIVE") adminUser.sessionVersion += 1;
      }
      if (d.resetAdminPassword || d.generateTempPassword) {
        const nextPass = d.resetAdminPassword || generateTemporaryPassword(10);
        adminUser.passwordHash = await hashPassword(nextPass);
        adminUser.mustChangePassword = true;
        adminUser.sessionVersion += 1;
        generatedCredentials = {
          adminId: org.adminCode || adminUser.permanentId || adminUser.username.toUpperCase(),
          temporaryPassword: nextPass,
        };
      }
      if (d.ownerName !== undefined) adminUser.fullName = d.ownerName;
      await adminUser.save();
    }
  }

  if (
    d.paymentStatus !== undefined ||
    d.durationMonths !== undefined ||
    d.maxStudentCapacity !== undefined ||
    d.extendDays !== undefined
  ) {
    await PaymentRecord.create({
      organizationId: org._id,
      planName: org.planPlaceholder,
      amountInr: org.subscriptionAmountInr ?? 1000,
      currency: "INR",
      billingCycle: d.durationMonths
        ? d.durationMonths === 1
          ? "MONTHLY"
          : `${d.durationMonths}_MONTHS`
        : "MONTHLY",
      assignedCapacity: org.maxStudentCapacity,
      status: org.paymentStatus,
      periodStart: org.subscriptionStartDate,
      periodEnd: org.subscriptionExpiryDate,
      paymentReference: org.paymentReference,
      notes: d.extendDays
        ? `Extended by ${d.extendDays} days by Platform Owner`
        : d.durationMonths
        ? `Marked PAID for ${d.durationMonths} month${d.durationMonths > 1 ? "s" : ""} (${d.durationMonths * 30} days) by Platform Owner`
        : "Updated by Platform Owner",
      recordedBy: auth.session.userId,
    });
  }

  await recordAuditLog({
    organizationId: org._id,
    actorUserId: auth.session.userId,
    actorRole: "PLATFORM_OWNER",
    action: shouldApprove
      ? "ORGANIZATION_APPROVED"
      : d.action === "REJECT_REGISTRATION"
      ? "ORGANIZATION_REJECTED"
      : d.resetAdminPassword || d.generateTempPassword
      ? "ORG_CREDENTIALS_RESET"
      : "ORGANIZATION_UPDATED",
    targetType: "Organization",
    targetId: String(org._id),
    details: `Status=${org.status}, Sub=${org.subscriptionStatus}, AdminID=${org.adminCode ?? "pending"}, Capacity=${org.maxStudentCapacity}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({
    organization: org,
    generatedCredentials,
  });
}
