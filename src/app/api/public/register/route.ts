import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models";
import { generateUniqueOrgCode } from "@/lib/id-generator";
import { paymentGateway } from "@/lib/payment-gateway";
import {
  getSubscriptionTier,
  SUBSCRIPTION_PLAN_ID_REGEX,
  type SubscriptionPlanId,
} from "@/lib/subscription";
import {
  checkRateLimit,
  csrfForbiddenResponse,
  getClientIp,
  verifyCsrfOrigin,
} from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

const registerOrgSchema = z.object({
  type: z.enum(["COACHING_CENTRE", "PRIVATE_TUTOR"]),
  name: z.string().trim().min(2, "Enter coaching centre or teacher name.").max(160),
  ownerName: z.string().trim().min(2, "Enter owner or teacher full name.").max(120),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z.string().trim().min(7, "Enter a valid mobile number.").max(25),
  address: z.string().trim().min(4, "Enter institute or tuition address.").max(400),
  teachingExperience: z.string().trim().max(120).optional(),
  classesTaught: z
    .array(z.string().trim().min(1).max(60))
    .min(1, "Add at least one class taught."),
  subjectsTaught: z
    .array(z.string().trim().min(1).max(60))
    .min(1, "Add at least one subject taught."),
  currentStudentCount: z.number().int().min(0).max(100000),
  maxStudentCapacity: z.number().int().min(1).max(100000),
  planId: z
    .string()
    .regex(SUBSCRIPTION_PLAN_ID_REGEX, "Invalid subscription plan selected.")
    .optional(),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();

  const ip = getClientIp(req);
  const rl = checkRateLimit(`register:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again in a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = registerOrgSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const tier = getSubscriptionTier(d.planId, d.maxStudentCapacity);
    const resolvedCapacity = d.planId
      ? tier.maxStudents
      : Math.max(d.maxStudentCapacity, d.currentStudentCount);

    if (d.currentStudentCount > resolvedCapacity) {
      return NextResponse.json(
        {
          error: d.planId
            ? `Enrolled students (${d.currentStudentCount}) exceed ${tier.shortLabel}. Select a 50-student plan.`
            : "Required student capacity cannot be less than currently enrolled students.",
        },
        { status: 400 }
      );
    }

    await connectDB();

    const cleanEmail = d.email.toLowerCase();
    const cleanPhone = d.phone.replace(/\s+/g, "");

    const existing = await Organization.findOne({
      status: { $in: ["ACTIVE", "PENDING", "SUSPENDED"] },
      $or: [{ email: cleanEmail }, { phone: cleanPhone }],
    }).select("_id name orgCode status subscriptionStatus subscriptionPlan subscriptionAmountInr maxStudentCapacity");

    if (existing) {
      if (
        existing.status === "PENDING" &&
        existing.subscriptionStatus === "PENDING_PAYMENT"
      ) {
        if (d.planId) {
          existing.subscriptionPlan = tier.id;
          existing.subscriptionAmountInr = tier.amountInr;
          existing.maxStudentCapacity = tier.maxStudents;
          existing.planPlaceholder = tier.name;
          await existing.save();
        }
        const activeTier = getSubscriptionTier(
          (d.planId as SubscriptionPlanId | undefined) || existing.subscriptionPlan,
          existing.maxStudentCapacity
        );
        const order = await paymentGateway.createOrder({
          organizationId: String(existing._id),
          organizationName: existing.name,
          email: cleanEmail,
          amountInr: activeTier.amountInr,
          purpose: "INITIAL_SUBSCRIPTION",
        });
        return NextResponse.json(
          {
            resumedPending: true,
            organization: {
              _id: String(existing._id),
              orgCode: existing.orgCode,
              name: existing.name,
              subscriptionPlan: activeTier.id,
              subscriptionAmountInr: activeTier.amountInr,
              maxStudentCapacity: activeTier.maxStudents,
            },
            checkoutOrder: order,
          },
          { status: 200 }
        );
      }
      return NextResponse.json(
        {
          error:
            "An organization or private tutor registration with this email or mobile number already exists.",
        },
        { status: 409 }
      );
    }

    const dedup = (arr: string[]) =>
      Array.from(new Set(arr.map((s) => s.trim()).filter(Boolean)));

    const orgCode = await generateUniqueOrgCode(d.type, d.name);

    const org = await Organization.create({
      orgCode,
      type: d.type,
      name: d.name,
      ownerName: d.ownerName,
      email: cleanEmail,
      phone: cleanPhone,
      address: d.address,
      teachingExperience: d.teachingExperience,
      classesTaught: dedup(d.classesTaught),
      subjectsTaught: dedup(d.subjectsTaught),
      currentStudentCount: d.currentStudentCount,
      maxStudentCapacity: resolvedCapacity,
      status: "PENDING",
      paymentStatus: "UNPAID",
      subscriptionPlan: tier.id,
      subscriptionAmountInr: tier.amountInr,
      subscriptionStatus: "PENDING_PAYMENT",
      planPlaceholder: tier.name,
    });

    const checkoutOrder = await paymentGateway.createOrder({
      organizationId: String(org._id),
      organizationName: org.name,
      email: org.email,
      amountInr: tier.amountInr,
      purpose: "INITIAL_SUBSCRIPTION",
    });

    await recordAuditLog({
      organizationId: org._id,
      actorRole: "SYSTEM",
      action: "ORGANIZATION_REGISTERED",
      targetType: "Organization",
      targetId: String(org._id),
      details: `${d.type}: ${d.name} (${orgCode}), plan=${tier.id} (₹${tier.amountInr}), capacity=${resolvedCapacity}`,
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        organization: {
          _id: String(org._id),
          orgCode: org.orgCode,
          name: org.name,
          type: org.type,
          ownerName: org.ownerName,
          email: org.email,
          subscriptionPlan: tier.id,
          subscriptionAmountInr: tier.amountInr,
          maxStudentCapacity: resolvedCapacity,
          status: org.status,
          subscriptionStatus: org.subscriptionStatus,
        },
        checkoutOrder,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/public/register] error:", err);
    return NextResponse.json(
      { error: "Unable to complete registration right now." },
      { status: 500 }
    );
  }
}
