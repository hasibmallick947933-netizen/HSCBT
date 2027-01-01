import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Organization, PaymentRecord } from "@/models";
import { csrfForbiddenResponse, getClientIp, verifyCsrfOrigin } from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

import {
  addDays,
  MONTHLY_SUBSCRIPTION_INR,
  SUBSCRIPTION_PERIOD_DAYS,
  SUBSCRIPTION_TIERS,
} from "@/lib/subscription";

const updatePaymentSchema = z.object({
  organizationId: z.string(),
  status: z.enum(["PAID", "UNPAID", "TRIAL"]),
  planName: z.string().trim().min(1).max(120).optional(),
  assignedCapacity: z.number().int().min(1).optional(),
  extendDays: z.number().int().min(1).max(365).optional(),
  paymentReference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function GET() {
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  await connectDB();
  const [organizations, records, razorpayRecords] = await Promise.all([
    Organization.find({})
      .select(
        "name orgCode adminCode type ownerName email phone maxStudentCapacity paymentStatus subscriptionPlan subscriptionStatus subscriptionAmountInr subscriptionStartDate subscriptionExpiryDate planPlaceholder paymentReference status"
      )
      .sort({ createdAt: -1 })
      .lean(),
    PaymentRecord.find({})
      .populate("organizationId", "name orgCode type ownerName email subscriptionPlan")
      .sort({ recordedAt: -1 })
      .limit(100)
      .lean(),
    PaymentRecord.find({
      $or: [
        { gatewayProvider: "RAZORPAY" },
        { gatewayPaymentId: /^pay_/i },
        { paymentReference: /^pay_/i },
        { gatewayOrderId: /^order_/i },
      ],
    })
      .populate("organizationId", "name orgCode type ownerName email phone subscriptionPlan")
      .sort({ recordedAt: -1 })
      .limit(200)
      .lean(),
  ]);

  const paidRazorpay = razorpayRecords.filter((r) => r.status === "PAID");
  const uniquePaidOrgIds = new Set(
    paidRazorpay.map((r) => {
      const orgRef = r.organizationId as unknown as { _id?: unknown } | undefined;
      return String(orgRef?._id ?? r.organizationId ?? "");
    })
  );

  const matchRecordToPreset = (
    r: (typeof paidRazorpay)[number],
    tier: (typeof SUBSCRIPTION_TIERS)[number]
  ) => {
    if (r.planName && r.planName === tier.name) return true;
    if (typeof r.amountInr === "number" && r.amountInr === tier.amountInr) {
      if (tier.maxStudents === 30) {
        return !r.assignedCapacity || r.assignedCapacity <= 30;
      }
      return !r.assignedCapacity || r.assignedCapacity > 30;
    }
    return false;
  };

  const planBreakdown = SUBSCRIPTION_TIERS.map((tier) => {
    const matched = paidRazorpay.filter((r) => matchRecordToPreset(r, tier));
    const orgIds = new Set(
      matched.map((r) => {
        const orgRef = r.organizationId as unknown as { _id?: unknown } | undefined;
        return String(orgRef?._id ?? r.organizationId ?? "");
      })
    );
    return {
      planId: tier.id,
      planName: tier.name,
      amountInr: tier.amountInr,
      durationMonths: tier.durationMonths,
      maxStudents: tier.maxStudents,
      transactionsCount: matched.length,
      organizationsCount: orgIds.size,
      totalCollectedInr: matched.reduce((sum, r) => sum + (r.amountInr || 0), 0),
    };
  });

  const customMatched = paidRazorpay.filter(
    (r) => !SUBSCRIPTION_TIERS.some((tier) => matchRecordToPreset(r, tier))
  );
  if (customMatched.length > 0) {
    const orgIds = new Set(
      customMatched.map((r) => {
        const orgRef = r.organizationId as unknown as { _id?: unknown } | undefined;
        return String(orgRef?._id ?? r.organizationId ?? "");
      })
    );
    planBreakdown.push({
      planId: "CUSTOM_MULTI",
      planName: "Custom Multi-Month (4+ Months)",
      amountInr: 0,
      durationMonths: 4,
      maxStudents: 50,
      transactionsCount: customMatched.length,
      organizationsCount: orgIds.size,
      totalCollectedInr: customMatched.reduce((sum, r) => sum + (r.amountInr || 0), 0),
    });
  }

  const razorpaySummary = {
    totalTransactions: paidRazorpay.length,
    uniqueOrganizations: uniquePaidOrgIds.size,
    totalRevenueInr: paidRazorpay.reduce((sum, r) => sum + (r.amountInr || 0), 0),
    planBreakdown,
  };

  return NextResponse.json({
    organizations,
    records,
    razorpayRecords,
    razorpaySummary,
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = updatePaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payment payload" },
      { status: 400 }
    );
  }

  await connectDB();
  const org = await Organization.findById(parsed.data.organizationId);
  if (!org) {
    return NextResponse.json({ error: "Organization not found." }, { status: 404 });
  }

  const now = new Date();
  org.paymentStatus = parsed.data.status;
  if (parsed.data.planName) org.planPlaceholder = parsed.data.planName;
  if (parsed.data.assignedCapacity) org.maxStudentCapacity = parsed.data.assignedCapacity;
  if (parsed.data.paymentReference !== undefined) {
    org.paymentReference = parsed.data.paymentReference;
  }
  if (parsed.data.status === "PAID") {
    const base =
      org.subscriptionExpiryDate && org.subscriptionExpiryDate > now
        ? org.subscriptionExpiryDate
        : now;
    if (!org.subscriptionStartDate) org.subscriptionStartDate = now;
    org.subscriptionExpiryDate = addDays(
      base,
      parsed.data.extendDays ?? SUBSCRIPTION_PERIOD_DAYS
    );
    org.subscriptionStatus = org.status === "ACTIVE" ? "ACTIVE" : "PENDING_APPROVAL";
  } else if (parsed.data.status === "UNPAID") {
    org.subscriptionStatus = "EXPIRED";
  }
  await org.save();

  const record = await PaymentRecord.create({
    organizationId: org._id,
    planName: org.planPlaceholder,
    amountInr: org.subscriptionAmountInr ?? MONTHLY_SUBSCRIPTION_INR,
    currency: "INR",
    billingCycle: "MONTHLY",
    assignedCapacity: org.maxStudentCapacity,
    status: org.paymentStatus,
    periodStart: org.subscriptionStartDate,
    periodEnd: org.subscriptionExpiryDate,
    paymentReference: org.paymentReference,
    notes: parsed.data.notes,
    recordedBy: auth.session.userId,
  });

  await recordAuditLog({
    organizationId: org._id,
    actorUserId: auth.session.userId,
    actorRole: "PLATFORM_OWNER",
    action: "PAYMENT_STATUS_UPDATED",
    targetType: "Organization",
    targetId: String(org._id),
    details: `${org.name}: status=${org.paymentStatus}, cap=${org.maxStudentCapacity}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ record }, { status: 201 });
}
