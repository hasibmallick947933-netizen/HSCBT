import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Organization, PaymentRecord } from "@/models";
import { csrfForbiddenResponse, getClientIp, verifyCsrfOrigin } from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

import { addDays, MONTHLY_SUBSCRIPTION_INR, SUBSCRIPTION_PERIOD_DAYS } from "@/lib/subscription";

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
  const [organizations, records] = await Promise.all([
    Organization.find({})
      .select(
        "name orgCode adminCode type maxStudentCapacity paymentStatus subscriptionStatus subscriptionAmountInr subscriptionStartDate subscriptionExpiryDate planPlaceholder paymentReference status"
      )
      .sort({ createdAt: -1 })
      .lean(),
    PaymentRecord.find({})
      .populate("organizationId", "name orgCode type")
      .sort({ recordedAt: -1 })
      .limit(100)
      .lean(),
  ]);

  return NextResponse.json({ organizations, records });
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
