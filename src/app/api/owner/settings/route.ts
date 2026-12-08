import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, requireRole, verifyPassword } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { AuditLog, PlatformOwner, User } from "@/models";
import { isCloudinaryConfigured } from "@/lib/storage";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

export async function GET(req: NextRequest) {
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  await connectDB();
  const limit = Math.min(200, Number(req.nextUrl.searchParams.get("limit") || 50));
  const [ownerProfile, auditLogs] = await Promise.all([
    PlatformOwner.findOne({ userId: auth.session.userId }).lean(),
    AuditLog.find({})
      .populate("actorUserId", "fullName username")
      .populate("organizationId", "name orgCode")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean(),
  ]);

  return NextResponse.json({
    branding: ownerProfile ?? {
      platformName: "ExamGrid",
      platformTagline: "Multi-Tenant CBT Examination Platform",
      primaryColor: "#0b1b3d",
      accentColor: "#2563eb",
    },
    environment: {
      cloudinaryConfigured: isCloudinaryConfigured(),
      mongodbConfigured: Boolean(process.env.MONGODB_URI),
    },
    auditLogs,
  });
}

const patchSettingsSchema = z.object({
  platformName: z.string().trim().min(2).max(80).optional(),
  platformTagline: z.string().trim().max(150).optional(),
  platformLogoUrl: z.string().trim().optional(),
  primaryColor: z.string().trim().optional(),
  accentColor: z.string().trim().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).optional(),
});

export async function PATCH(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = patchSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings payload" },
      { status: 400 }
    );
  }

  await connectDB();
  const d = parsed.data;

  if (d.newPassword) {
    if (!d.currentPassword) {
      return NextResponse.json(
        { error: "Current password is required to change password." },
        { status: 400 }
      );
    }
    const ownerUser = await User.findById(auth.session.userId).select("+passwordHash");
    if (!ownerUser || !(await verifyPassword(d.currentPassword, ownerUser.passwordHash))) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }
    ownerUser.passwordHash = await hashPassword(d.newPassword);
    ownerUser.sessionVersion += 1;
    await ownerUser.save();
  }

  const brandingUpdate: Record<string, unknown> = {};
  if (d.platformName !== undefined) brandingUpdate.platformName = d.platformName;
  if (d.platformTagline !== undefined) brandingUpdate.platformTagline = d.platformTagline;
  if (d.platformLogoUrl !== undefined) brandingUpdate.platformLogoUrl = d.platformLogoUrl;
  if (d.primaryColor !== undefined) brandingUpdate.primaryColor = d.primaryColor;
  if (d.accentColor !== undefined) brandingUpdate.accentColor = d.accentColor;

  if (Object.keys(brandingUpdate).length > 0) {
    await PlatformOwner.findOneAndUpdate(
      { userId: auth.session.userId },
      { $set: brandingUpdate },
      { upsert: true }
    );
  }

  return NextResponse.json({ ok: true });
}
