import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  attachSessionCookie,
  getServerSession,
  hashPassword,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Organization, Student, User } from "@/models";
import {
  csrfForbiddenResponse,
  getClientIp,
  verifyCsrfOrigin,
} from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6, "New password must be at least 6 characters.").max(128),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid password payload." },
        { status: 400 }
      );
    }

    await connectDB();
    const user = await User.findById(session.userId).select("+passwordHash");
    if (!user || !user.isActive || user.sessionVersion !== session.sessionVersion) {
      return NextResponse.json({ error: "Session invalidated." }, { status: 401 });
    }

    const ok = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    if (parsed.data.currentPassword === parsed.data.newPassword) {
      return NextResponse.json(
        { error: "Choose a new password different from your temporary password." },
        { status: 400 }
      );
    }

    user.passwordHash = await hashPassword(parsed.data.newPassword);
    user.mustChangePassword = false;
    user.sessionVersion += 1;
    await user.save();

    let organizationName = session.organizationName;
    let organizationType = session.organizationType;
    let rollNumber = session.rollNumber;

    if (user.organizationId) {
      const org = await Organization.findById(user.organizationId)
        .select("name type")
        .lean();
      if (org) {
        organizationName = org.name;
        organizationType = org.type;
      }
      if (user.role === "STUDENT") {
        const stud = await Student.findOne({ userId: user._id })
          .select("rollNumber")
          .lean();
        if (stud) rollNumber = stud.rollNumber;
      }
    }

    const newToken = await signSessionToken({
      userId: String(user._id),
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      organizationId: user.organizationId ? String(user.organizationId) : undefined,
      organizationName,
      organizationType,
      sessionVersion: user.sessionVersion,
      rollNumber,
    });

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user._id,
      actorRole: user.role,
      action: "PASSWORD_CHANGED",
      targetType: "User",
      targetId: String(user._id),
      ipAddress: getClientIp(req),
    });

    const res = NextResponse.json({ ok: true, mustChangePassword: false });
    attachSessionCookie(res, newToken, req);
    return res;
  } catch (err) {
    console.error("[POST /api/auth/change-password] error:", err);
    return NextResponse.json(
      { error: "Unable to change password right now." },
      { status: 500 }
    );
  }
}
