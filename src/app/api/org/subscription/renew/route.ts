import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantSession } from "@/lib/tenant";
import { Organization, PaymentRecord } from "@/models";
import { paymentGateway } from "@/lib/payment-gateway";
import {
  addDays,
  computeSubscriptionSnapshot,
  MONTHLY_SUBSCRIPTION_INR,
  SUBSCRIPTION_PERIOD_DAYS,
} from "@/lib/subscription";
import {
  csrfForbiddenResponse,
  getClientIp,
  verifyCsrfOrigin,
} from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;
  const { ctx } = guard;

  const [org, payments] = await Promise.all([
    Organization.findById(ctx.organizationId).lean(),
    PaymentRecord.find({ organizationId: ctx.organizationId })
      .sort({ recordedAt: -1 })
      .limit(20)
      .lean(),
  ]);

  if (!org) {
    return NextResponse.json({ error: "Organization not found." }, { status: 404 });
  }

  const checkoutOrder = await paymentGateway.createOrder({
    organizationId: ctx.organizationId,
    organizationName: org.name,
    email: org.email,
    amountInr: MONTHLY_SUBSCRIPTION_INR,
    purpose: "MONTHLY_RENEWAL",
  });

  return NextResponse.json({
    subscription: computeSubscriptionSnapshot(org),
    checkoutOrder,
    payments,
  });
}

const renewSchema = z.union([
  z.object({
    razorpay_order_id: z.string().trim().min(1),
    razorpay_payment_id: z.string().trim().min(1),
    razorpay_signature: z.string().trim().min(1),
  }),
  z.object({
    orderId: z.string().min(4),
    paymentId: z.string().trim().min(6).max(120),
    checkoutSignature: z.string().min(16),
  }),
]);

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;
  const { ctx } = guard;

  try {
    const body = await req.json();
    const parsed = renewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid renewal payment details." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const orderId = "razorpay_order_id" in d ? d.razorpay_order_id : d.orderId;
    const paymentId = "razorpay_payment_id" in d ? d.razorpay_payment_id : d.paymentId;

    const verification = await paymentGateway.verifyPayment({
      organizationId: ctx.organizationId,
      orderId,
      paymentId,
      checkoutSignature: "checkoutSignature" in d ? d.checkoutSignature : undefined,
      razorpaySignature: "razorpay_signature" in d ? d.razorpay_signature : undefined,
    });

    if (!verification.verified) {
      return NextResponse.json(
        { error: verification.error ?? "Renewal payment verification failed." },
        { status: 400 }
      );
    }

    const org = await Organization.findById(ctx.organizationId);
    if (!org) {
      return NextResponse.json({ error: "Organization not found." }, { status: 404 });
    }

    const now = new Date();
    const baseDate =
      org.subscriptionExpiryDate && org.subscriptionExpiryDate > now
        ? org.subscriptionExpiryDate
        : now;
    const newExpiry = addDays(baseDate, SUBSCRIPTION_PERIOD_DAYS);

    if (!org.subscriptionStartDate || org.subscriptionStatus === "EXPIRED") {
      org.subscriptionStartDate = now;
    }
    org.subscriptionExpiryDate = newExpiry;
    org.subscriptionStatus = "ACTIVE";
    org.paymentStatus = "PAID";
    org.subscriptionAmountInr = MONTHLY_SUBSCRIPTION_INR;
    org.paymentReference = verification.transactionReference;
    await org.save();

    await PaymentRecord.create({
      organizationId: org._id,
      planName: `Monthly SaaS Renewal (₹${MONTHLY_SUBSCRIPTION_INR}/month)`,
      amountInr: MONTHLY_SUBSCRIPTION_INR,
      currency: "INR",
      billingCycle: "MONTHLY",
      assignedCapacity: org.maxStudentCapacity,
      status: "PAID",
      periodStart: now,
      periodEnd: newExpiry,
      gatewayProvider: verification.provider,
      gatewayOrderId: orderId,
      gatewayPaymentId: verification.transactionReference,
      paymentReference: verification.transactionReference,
      paymentMethodPlaceholder: `${verification.provider} · Monthly Renewal`,
      notes: "Organization monthly subscription renewed.",
      recordedBy: ctx.session.userId,
    });

    await recordAuditLog({
      organizationId: org._id,
      actorUserId: ctx.session.userId,
      actorRole: "ORG_ADMIN",
      action: "SUBSCRIPTION_RENEWED",
      targetType: "Organization",
      targetId: String(org._id),
      details: `Renewed for 30 days until ${newExpiry.toISOString()}, Ref=${verification.transactionReference}`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({
      ok: true,
      subscription: computeSubscriptionSnapshot(org),
    });
  } catch (err) {
    console.error("[POST /api/org/subscription/renew] error:", err);
    return NextResponse.json(
      { error: "Unable to process subscription renewal." },
      { status: 500 }
    );
  }
}
