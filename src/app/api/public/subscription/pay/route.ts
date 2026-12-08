import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Organization, PaymentRecord } from "@/models";
import { paymentGateway } from "@/lib/payment-gateway";
import {
  addDays,
  MONTHLY_SUBSCRIPTION_INR,
  SUBSCRIPTION_PERIOD_DAYS,
} from "@/lib/subscription";
import {
  csrfForbiddenResponse,
  getClientIp,
  verifyCsrfOrigin,
} from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

const paySubscriptionSchema = z.union([
  z.object({
    organizationId: z.string().min(1),
    razorpay_order_id: z.string().trim().min(1),
    razorpay_payment_id: z.string().trim().min(1),
    razorpay_signature: z.string().trim().min(1),
  }),
  z.object({
    organizationId: z.string().min(1),
    orderId: z.string().min(4),
    paymentId: z.string().trim().min(6).max(120),
    checkoutSignature: z.string().min(16),
  }),
]);

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();

  try {
    const body = await req.json();
    const parsed = paySubscriptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payment confirmation details." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    await connectDB();

    const org = await Organization.findById(d.organizationId);
    if (!org) {
      return NextResponse.json({ error: "Registration record not found." }, { status: 404 });
    }

    if (org.paymentStatus === "PAID" && org.subscriptionStatus !== "PENDING_PAYMENT") {
      return NextResponse.json(
        {
          alreadyPaid: true,
          organization: {
            _id: String(org._id),
            orgCode: org.orgCode,
            name: org.name,
            status: org.status,
            paymentStatus: org.paymentStatus,
            subscriptionStatus: org.subscriptionStatus,
          },
        },
        { status: 200 }
      );
    }

    const orderId = "razorpay_order_id" in d ? d.razorpay_order_id : d.orderId;
    const paymentId = "razorpay_payment_id" in d ? d.razorpay_payment_id : d.paymentId;

    const verification = await paymentGateway.verifyPayment({
      organizationId: String(org._id),
      orderId,
      paymentId,
      checkoutSignature: "checkoutSignature" in d ? d.checkoutSignature : undefined,
      razorpaySignature: "razorpay_signature" in d ? d.razorpay_signature : undefined,
    });

    if (!verification.verified) {
      return NextResponse.json(
        { error: verification.error ?? "Payment verification failed." },
        { status: 400 }
      );
    }

    const now = new Date();
    const expiry = addDays(now, SUBSCRIPTION_PERIOD_DAYS);

    org.paymentStatus = "PAID";
    org.subscriptionStatus =
      org.status === "ACTIVE" ? "ACTIVE" : "PENDING_APPROVAL";
    org.subscriptionAmountInr = MONTHLY_SUBSCRIPTION_INR;
    org.subscriptionPlan = "MONTHLY_1000";
    org.subscriptionStartDate = now;
    org.subscriptionExpiryDate = expiry;
    org.paymentReference = verification.transactionReference;
    await org.save();

    await PaymentRecord.create({
      organizationId: org._id,
      planName: `Monthly SaaS Plan (₹${MONTHLY_SUBSCRIPTION_INR}/month)`,
      amountInr: MONTHLY_SUBSCRIPTION_INR,
      currency: "INR",
      billingCycle: "MONTHLY",
      assignedCapacity: org.maxStudentCapacity,
      status: "PAID",
      periodStart: now,
      periodEnd: expiry,
      gatewayProvider: verification.provider,
      gatewayOrderId: orderId,
      gatewayPaymentId: verification.transactionReference,
      paymentReference: verification.transactionReference,
      paymentMethodPlaceholder: `${verification.provider} · ₹${MONTHLY_SUBSCRIPTION_INR}/month`,
      notes: "Initial ₹1,000 monthly subscription completed upon registration.",
    });

    await recordAuditLog({
      organizationId: org._id,
      actorRole: "SYSTEM",
      action: "SUBSCRIPTION_PAYMENT_COMPLETED",
      targetType: "Organization",
      targetId: String(org._id),
      details: `Amount=₹${MONTHLY_SUBSCRIPTION_INR}, Ref=${verification.transactionReference}, Awaiting Platform Owner Approval`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({
      ok: true,
      organization: {
        _id: String(org._id),
        orgCode: org.orgCode,
        name: org.name,
        type: org.type,
        status: org.status,
        paymentStatus: org.paymentStatus,
        subscriptionStatus: org.subscriptionStatus,
        subscriptionAmountInr: MONTHLY_SUBSCRIPTION_INR,
        subscriptionStartDate: now.toISOString(),
        subscriptionExpiryDate: expiry.toISOString(),
        paymentReference: verification.transactionReference,
      },
    });
  } catch (err) {
    console.error("[POST /api/public/subscription/pay] error:", err);
    return NextResponse.json(
      { error: "Unable to verify payment right now." },
      { status: 500 }
    );
  }
}
