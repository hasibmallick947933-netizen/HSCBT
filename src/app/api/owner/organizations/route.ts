import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, requireRole } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import {
  generatePermanentAdminId,
  generateTemporaryPassword,
  generateUniqueOrgCode,
} from "@/lib/id-generator";
import {
  addDays,
  computeSubscriptionSnapshot,
  getSubscriptionTier,
  MONTHLY_SUBSCRIPTION_INR,
  SUBSCRIPTION_PERIOD_DAYS,
  SUBSCRIPTION_PLAN_ID_REGEX,
} from "@/lib/subscription";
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
import {
  csrfForbiddenResponse,
  escapeRegex,
  getClientIp,
  verifyCsrfOrigin,
} from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

const createOrgSchema = z.object({
  type: z.enum(["COACHING_CENTRE", "PRIVATE_TUTOR"]),
  name: z.string().trim().min(2).max(160),
  logoUrl: z.string().trim().optional(),
  ownerName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(6).max(30),
  address: z.string().trim().max(400).optional(),
  teachingExperience: z.string().trim().max(120).optional(),
  classesTaught: z.array(z.string().trim().min(1).max(60)).max(30).optional().default([]),
  subjectsTaught: z.array(z.string().trim().min(1).max(60)).max(30).optional().default([]),
  username: z.string().trim().min(3).max(60).optional().or(z.literal("")),
  initialPassword: z.string().min(6).max(128).optional().or(z.literal("")),
  maxStudentCapacity: z.number().int().min(1).max(100000).default(50),
  subscriptionDays: z.number().int().min(1).max(3650).default(SUBSCRIPTION_PERIOD_DAYS),
  planId: z
    .string()
    .regex(SUBSCRIPTION_PLAN_ID_REGEX, "Invalid subscription plan.")
    .optional(),
  subscriptionAmountInr: z.number().int().min(0).max(500000).optional(),
  status: z.enum(["ACTIVE", "DEACTIVATED", "SUSPENDED", "PENDING"]).default("ACTIVE"),
  paymentStatus: z.enum(["PAID", "UNPAID", "TRIAL"]).default("PAID"),
  planPlaceholder: z.string().trim().max(120).optional(),
  paymentReference: z.string().trim().max(120).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  await connectDB();
  const sp = req.nextUrl.searchParams;
  const type = sp.get("type");
  const status = sp.get("status");
  const search = sp.get("search")?.trim();
  const sortBy = sp.get("sortBy") || "createdAt";
  const sortOrder = sp.get("sortOrder") === "asc" ? 1 : -1;
  const page = Math.max(1, Number(sp.get("page") || 1));
  const limit = Math.min(50, Math.max(1, Number(sp.get("limit") || 12)));

  const query: Record<string, unknown> = {};
  if (type && ["COACHING_CENTRE", "PRIVATE_TUTOR"].includes(type)) {
    query.type = type;
  }
  if (status && ["ACTIVE", "DEACTIVATED", "SUSPENDED", "PENDING"].includes(status)) {
    query.status = status;
  }
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    query.$or = [{ name: rx }, { ownerName: rx }, { orgCode: rx }, { email: rx }];
  }

  const sortFieldMap: Record<string, string> = {
    name: "name",
    createdAt: "createdAt",
    maxStudentCapacity: "maxStudentCapacity",
    status: "status",
  };
  const sortSpec: Record<string, 1 | -1> = {
    [sortFieldMap[sortBy] || "createdAt"]: sortOrder,
  };

  const [total, orgs] = await Promise.all([
    Organization.countDocuments(query),
    Organization.find(query)
      .populate("adminUserId", "username fullName isActive lastLoginAt")
      .sort(sortSpec)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  const orgIds = orgs.map((o) => o._id);
  const [studentCounts, examCounts] = await Promise.all([
    Student.aggregate([
      { $match: { organizationId: { $in: orgIds } } },
      { $group: { _id: "$organizationId", count: { $sum: 1 } } },
    ]),
    Examination.aggregate([
      { $match: { organizationId: { $in: orgIds }, status: { $ne: "ARCHIVED" } } },
      { $group: { _id: "$organizationId", count: { $sum: 1 } } },
    ]),
  ]);

  const studMap = new Map(studentCounts.map((s) => [String(s._id), s.count]));
  const examMap = new Map(examCounts.map((e) => [String(e._id), e.count]));

  return NextResponse.json({
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    organizations: orgs.map((o) => ({
      ...o,
      _id: String(o._id),
      studentCount: studMap.get(String(o._id)) ?? 0,
      examinationCount: examMap.get(String(o._id)) ?? 0,
      subscription: computeSubscriptionSnapshot(o),
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const parsed = createOrgSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid organization payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    await connectDB();

    const requestedUsername = d.username?.trim().toLowerCase();
    if (requestedUsername) {
      const existingUser = await User.findOne({ username: requestedUsername }).lean();
      if (existingUser) {
        return NextResponse.json(
          { error: `Username "${requestedUsername}" is already taken.` },
          { status: 409 }
        );
      }
    }

    const [orgCode, permAdmin] = await Promise.all([
      generateUniqueOrgCode(d.type, d.name),
      generatePermanentAdminId({ type: d.type, instituteName: d.name }),
    ]);

    const username = requestedUsername || permAdmin.username;
    const adminCode = permAdmin.adminId;
    const tempPass = d.initialPassword?.trim() || generateTemporaryPassword(10);
    const tier = getSubscriptionTier(d.planId, d.maxStudentCapacity);
    const feeInr = d.subscriptionAmountInr ?? tier.amountInr;
    const now = new Date();
    const expiry = addDays(now, d.subscriptionDays || tier.durationDays || SUBSCRIPTION_PERIOD_DAYS);

    const org = await Organization.create({
      orgCode,
      adminCode,
      type: d.type,
      name: d.name,
      logoUrl: d.logoUrl || undefined,
      ownerName: d.ownerName,
      email: d.email.toLowerCase(),
      phone: d.phone,
      address: d.address,
      teachingExperience: d.teachingExperience,
      classesTaught: d.classesTaught,
      subjectsTaught: d.subjectsTaught,
      maxStudentCapacity: d.maxStudentCapacity,
      status: d.status,
      paymentStatus: d.paymentStatus,
      subscriptionPlan: d.planId || tier.id,
      subscriptionAmountInr: feeInr,
      subscriptionStatus: d.paymentStatus === "UNPAID" ? "EXPIRED" : "ACTIVE",
      subscriptionStartDate: now,
      subscriptionExpiryDate: expiry,
      planPlaceholder:
        d.planPlaceholder ||
        (d.planId
          ? tier.name
          : `Owner Assigned Plan (₹${feeInr.toLocaleString("en-IN")} · Up to ${d.maxStudentCapacity} students)`),
      paymentReference: d.paymentReference,
      approvedAt: d.status === "ACTIVE" ? now : undefined,
      approvedBy: d.status === "ACTIVE" ? auth.session.userId : undefined,
      createdBy: auth.session.userId,
    });

    const adminUser = await User.create({
      username,
      permanentId: adminCode,
      email: d.email.toLowerCase(),
      passwordHash: await hashPassword(tempPass),
      role: "ORG_ADMIN",
      organizationId: org._id,
      fullName: d.ownerName,
      isActive: d.status === "ACTIVE",
      mustChangePassword: !d.initialPassword?.trim(),
    });

    org.adminUserId = adminUser._id;
    await org.save();

    await Promise.all([
      OrganizationSetting.create({
        organizationId: org._id,
        onboardingCompleted: d.classesTaught.length > 0 && d.subjectsTaught.length > 0,
        defaultStrictTabPolicy: true,
        defaultViolationPolicy: "SUBMIT_AFTER_1",
      }),
      PaymentRecord.create({
        organizationId: org._id,
        planName: org.planPlaceholder,
        amountInr: feeInr ?? MONTHLY_SUBSCRIPTION_INR,
        currency: "INR",
        billingCycle: "MONTHLY",
        assignedCapacity: org.maxStudentCapacity,
        status: org.paymentStatus,
        periodStart: now,
        periodEnd: expiry,
        paymentReference: org.paymentReference || `OWNER-ASSIGNED-${orgCode}`,
        recordedBy: auth.session.userId,
      }),
      ...(d.subjectsTaught.length
        ? [
            Subject.insertMany(
              d.subjectsTaught.map((subName) => ({
                organizationId: org._id,
                name: subName,
                code: subName.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "SUB",
              }))
            ),
          ]
        : []),
      ...(d.classesTaught.length
        ? [
            ClassModel.insertMany(
              d.classesTaught.map((clsName, idx) => ({
                organizationId: org._id,
                name: clsName,
                order: idx + 1,
              }))
            ),
          ]
        : []),
    ]);

    await recordAuditLog({
      organizationId: org._id,
      actorUserId: auth.session.userId,
      actorRole: "PLATFORM_OWNER",
      action: "ORGANIZATION_CREATED",
      targetType: "Organization",
      targetId: String(org._id),
      details: `${d.type}: ${d.name} (${orgCode}), adminId=${adminCode}, capacity=${d.maxStudentCapacity}`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      {
        organization: org,
        adminId: adminCode,
        adminUsername: username,
        temporaryPassword: d.initialPassword?.trim() ? undefined : tempPass,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/owner/organizations] error:", err);
    return NextResponse.json(
      { error: "Failed to create organization." },
      { status: 500 }
    );
  }
}
