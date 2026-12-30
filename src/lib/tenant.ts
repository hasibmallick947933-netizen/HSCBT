import { NextResponse } from "next/server";
import { requireRole, type SessionPayload, type UserRole } from "./auth";
import { connectDB } from "./db";
import { Organization, User } from "@/models";
import {
  computeSubscriptionSnapshot,
  type SubscriptionSnapshot,
} from "./subscription";

export interface TenantContext {
  session: SessionPayload;
  organizationId: string;
  organizationCode: string;
  organizationName: string;
  organizationType: "COACHING_CENTRE" | "PRIVATE_TUTOR";
  maxStudentCapacity: number;
  logoUrl?: string;
  subscription: SubscriptionSnapshot;
}

/**
 * Authoritative multi-tenant guard.
 * Never trusts client-provided organizationId; derives tenant strictly from
 * verified session + live database membership + active organization status.
 */
export async function requireTenantSession(
  allowedRoles: Exclude<UserRole, "PLATFORM_OWNER">[]
): Promise<{ ctx: TenantContext } | { error: NextResponse }> {
  const auth = await requireRole(allowedRoles);
  if ("error" in auth) return auth;

  const { session } = auth;
  if (!session.organizationId) {
    return {
      error: NextResponse.json(
        { error: "Tenant membership missing for this account." },
        { status: 403 }
      ),
    };
  }

  await connectDB();
  const [user, org] = await Promise.all([
    User.findById(session.userId).lean(),
    Organization.findById(session.organizationId).lean(),
  ]);

  if (!user || !user.isActive || user.sessionVersion !== session.sessionVersion) {
    return {
      error: NextResponse.json(
        { error: "Account inactive or session revoked." },
        { status: 401 }
      ),
    };
  }

  if (String(user.organizationId ?? "") !== session.organizationId) {
    return {
      error: NextResponse.json(
        { error: "Organization membership mismatch." },
        { status: 403 }
      ),
    };
  }

  if (!org || org.status !== "ACTIVE") {
    return {
      error: NextResponse.json(
        {
          error: `Organization is currently ${org?.status ?? "UNAVAILABLE"}. Contact the Platform Owner.`,
        },
        { status: 403 }
      ),
    };
  }

  const subscription = computeSubscriptionSnapshot(org);

  return {
    ctx: {
      session,
      organizationId: String(org._id),
      organizationCode: org.orgCode,
      organizationName: org.name,
      organizationType: org.type,
      maxStudentCapacity: org.maxStudentCapacity,
      logoUrl: org.logoUrl,
      subscription,
    },
  };
}

export function requireActiveSubscription(ctx: TenantContext): NextResponse | null {
  if (ctx.subscription.isActive) return null;
  return NextResponse.json(
    {
      code: "SUBSCRIPTION_EXPIRED",
      error:
        "Your organization subscription has expired or is unpaid. Renew your plan (from ₹1,000/month) to create examinations, add questions, or enroll new students. Existing records remain preserved.",
      subscription: ctx.subscription,
    },
    { status: 402 }
  );
}
