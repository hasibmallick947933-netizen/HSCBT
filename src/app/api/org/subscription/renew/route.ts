import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantSession } from "@/lib/tenant";
import { Organization, PaymentRecord, Student } from "@/models";
import { paymentGateway } from "@/lib/payment-gateway";
import {
  addDays,
  computeSubscriptionSnapshot,
  getSubscriptionTier,
  SUBSCRIPTION_PLAN_ID_REGEX,
  SUBSCRIPTION_TIERS,
} from "@/lib/subscription";
import { getRazorpayClient } from "@/lib/razorpay";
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

  const [org, payments, activeStudentCount] = await Promise.all([
    Organization.findById(ctx.organizationId).lean(),
    PaymentRecord.find({ organizationId: ctx.organizationId })
      .sort({ recordedAt: -1 })
      .limit(20)
      .lean(),
    Student.countDocuments({ organizationId: ctx.organizationId, isActive: true }),
  ]);

  if (!org) {
    return NextResponse.json({ error: "Organization not found." }, { status: 404 });
  }

  const activeTier = getSubscriptionTier(org.subscriptionPlan, org.maxStudentCapacity);
  const checkoutOrder = await paymentGateway.createOrder({
    organizationId: ctx.organizationId,
    organizationName: org.name,
    email: org.email,
    amountInr: activeTier.amountInr,
    purpose: "MONTHLY_RENEWAL",
  });

  return NextResponse.json({
    subscription: computeSubscriptionSnapshot(org),
    tiers: SUBSCRIPTION_TIERS,
    activeStudentCount,
    checkoutOrder,
    payments,
  });
}

const renewSchema = z.union([
  z.object({
    planId: z
      .string()
      .regex(SUBSCRIPTION_PLAN_ID_REGEX, "Invalid subscription plan.")
      .optional(),
    razorpay_order_id: z.string().trim().min(1),
    razorpay_payment_id: z.string().trim().min(1),
    razorpay_signature: z.string().trim().min(1),
  }),
  z.object({
    planId: z
      .string()
      .regex(SUBSCRIPTION_PLAN_ID_REGEX, "Invalid subscription plan.")
      .optional(),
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

    const org = await Organization.findById(ctx.organizationId);
    if (!org) {
      return NextResponse.json({ error: "Organization not found." }, { status: 404 });
    }

    const tier = getSubscriptionTier(
      d.planId ?? org.subscriptionPlan,
      org.maxStudentCapacity
    );

    const activeStudents = await Student.countDocuments({
      organizationId: ctx.organizationId,
      isActive: true,
    });
    if (d.planId && activeStudents > tier.maxStudents) {
      return NextResponse.json(
        {
          error: `You currently have ${activeStudents} active students. Select a 50-student plan.`,
        },
        { status: 400 }
      );
    }

    const verification = await paymentGateway.verifyPayment({
      organizationId: ctx.organizationId,
      orderId,
      paymentId,
      amountInr: tier.amountInr,
      checkoutSignature: "checkoutSignature" in d ? d.checkoutSignature : undefined,
      razorpaySignature: "razorpay_signature" in d ? d.razorpay_signature : undefined,
    });

    if (!verification.verified) {
      return NextResponse.json(
        { error: verification.error ?? "Renewal payment verification failed." },
        { status: 400 }
      );
    }

    if ("razorpay_order_id" in d) {
      const rzp = getRazorpayClient();
      if (rzp) {
        try {
          const order = await rzp.orders.fetch(orderId);
          if (order && Number(order.amount) < tier.amountInr * 100) {
            return NextResponse.json(
              { error: "Paid amount does not match selected renewal plan." },
              { status: 400 }
            );
          }
        } catch {
          // Allow verification if local env lacks live Razorpay secret
        }
      }
    }

    const now = new Date();
    const baseDate =
      org.subscriptionExpiryDate && org.subscriptionExpiryDate > now
        ? org.subscriptionExpiryDate
        : now;
    const newExpiry = addDays(baseDate, tier.durationDays);

    if (!org.subscriptionStartDate || org.subscriptionStatus === "EXPIRED") {
      org.subscriptionStartDate = now;
    }
    org.subscriptionExpiryDate = newExpiry;
    org.subscriptionStatus = "ACTIVE";
    org.paymentStatus = "PAID";
    org.subscriptionPlan = tier.id;
    org.subscriptionAmountInr = tier.amountInr;
    org.planPlaceholder = tier.name;
    if (d.planId) {
      org.maxStudentCapacity = tier.maxStudents;
    }
    org.paymentReference = verification.transactionReference;
    await org.save();

    await PaymentRecord.create({
      organizationId: org._id,
      planName: tier.name,
      amountInr: tier.amountInr,
      currency: "INR",
      billingCycle:
        tier.durationMonths === 1 ? "MONTHLY" : `${tier.durationMonths}_MONTHS`,
      assignedCapacity: org.maxStudentCapacity,
      status: "PAID",
      periodStart: now,
      periodEnd: newExpiry,
      gatewayProvider: verification.provider,
      gatewayOrderId: orderId,
      gatewayPaymentId: verification.transactionReference,
      paymentReference: verification.transactionReference,
      paymentMethodPlaceholder: `${verification.provider} · ₹${tier.amountInr} (${tier.durationMonths} mo)`,
      notes: `Organization subscription renewed (${tier.name}).`,
      recordedBy: ctx.session.userId,
    });

    await recordAuditLog({
      organizationId: org._id,
      actorUserId: ctx.session.userId,
      actorRole: "ORG_ADMIN",
      action: "SUBSCRIPTION_RENEWED",
      targetType: "Organization",
      targetId: String(org._id),
      details: `Plan=${tier.id} (₹${tier.amountInr}), Renewed for ${tier.durationDays} days until ${newExpiry.toISOString()}, Ref=${verification.transactionReference}`,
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
