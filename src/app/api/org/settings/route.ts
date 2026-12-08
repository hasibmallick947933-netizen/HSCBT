import { NextRequest, NextResponse } from "next/server";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { requireTenantSession } from "@/lib/tenant";
import { Organization, OrganizationSetting, User } from "@/models";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

export async function GET() {
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const [org, settings] = await Promise.all([
    Organization.findById(guard.ctx.organizationId).lean(),
    OrganizationSetting.findOne({ organizationId: guard.ctx.organizationId }).lean(),
  ]);

  return NextResponse.json({
    organization: org,
    settings,
    subscription: guard.ctx.subscription,
  });
}

export async function PATCH(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const body = await req.json();

  if (body.newPassword) {
    if (!body.currentPassword || String(body.newPassword).length < 6) {
      return NextResponse.json(
        { error: "Current password and new password (min 6 chars) are required." },
        { status: 400 }
      );
    }
    const u = await User.findById(guard.ctx.session.userId).select("+passwordHash");
    if (!u || !(await verifyPassword(body.currentPassword, u.passwordHash))) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }
    u.passwordHash = await hashPassword(body.newPassword);
    u.mustChangePassword = false;
    u.sessionVersion += 1;
    await u.save();
  }

  if (
    body.defaultViolationPolicy ||
    body.onboardingCompleted !== undefined ||
    body.tagline !== undefined
  ) {
    await OrganizationSetting.findOneAndUpdate(
      { organizationId: guard.ctx.organizationId },
      {
        $set: {
          ...(body.defaultViolationPolicy
            ? { defaultViolationPolicy: body.defaultViolationPolicy }
            : {}),
          ...(body.onboardingCompleted !== undefined
            ? { onboardingCompleted: Boolean(body.onboardingCompleted) }
            : {}),
          ...(body.tagline !== undefined ? { tagline: String(body.tagline) } : {}),
        },
      },
      { upsert: true }
    );
  }

  return NextResponse.json({ ok: true });
}
