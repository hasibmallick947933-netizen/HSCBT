import { NextRequest, NextResponse } from "next/server";
import type { HydratedDocument } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Organization, Student, User } from "@/models";
import type { IUser } from "@/models/User";
import { attachSessionCookie, signSessionToken, verifyPassword } from "@/lib/auth";
import {
  checkRateLimit,
  csrfForbiddenResponse,
  getClientIp,
  verifyCsrfOrigin,
} from "@/lib/security";
import { recordAuditLog } from "@/lib/audit";

const loginSchema = z.object({
  username: z.string().trim().min(2).max(120),
  password: z.string().min(4).max(128),
  portal: z
    .enum(["COACHING_CENTRE", "PRIVATE_TUTOR", "STUDENT", "OWNER"])
    .optional(),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();

  const ip = getClientIp(req);
  const rl = checkRateLimit(`login:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid username and password." },
        { status: 400 }
      );
    }

    await connectDB();
    const trimmedInput = parsed.data.username.trim();
    const rawId = trimmedInput.includes("@")
      ? trimmedInput
      : trimmedInput.replace(/\s+/g, "");
    const identifier = rawId.toLowerCase();
    const upperId = rawId.toUpperCase();
    const portal = parsed.data.portal;

    let user = (await User.findOne({
      $or: [{ username: identifier }, { permanentId: upperId }],
    }).select("+passwordHash")) as HydratedDocument<IUser> | null;

    if (
      !user &&
      portal !== "COACHING_CENTRE" &&
      portal !== "PRIVATE_TUTOR"
    ) {
      const studByRoll = await Student.findOne({ rollNumber: upperId })
        .select("userId")
        .lean();
      if (studByRoll) {
        user = (await User.findById(studByRoll.userId).select(
          "+passwordHash"
        )) as HydratedDocument<IUser> | null;
      }
    }

    if (!user && identifier.includes("@")) {
      const emailCandidates = (await User.find({ email: identifier }).select(
        "+passwordHash"
      )) as HydratedDocument<IUser>[];
      if (emailCandidates.length === 1) {
        user = emailCandidates[0];
      } else if (emailCandidates.length > 1) {
        // Resolve the best candidate matching the requested portal & password
        const preferred = emailCandidates.filter((c) => {
          if (portal === "STUDENT") return c.role === "STUDENT";
          if (portal === "COACHING_CENTRE" || portal === "PRIVATE_TUTOR") {
            return c.role === "ORG_ADMIN";
          }
          return true;
        });
        const pool = preferred.length ? preferred : emailCandidates;

        for (const candidate of pool) {
          if (
            (portal === "COACHING_CENTRE" || portal === "PRIVATE_TUTOR") &&
            candidate.organizationId
          ) {
            const orgDoc = await Organization.findById(candidate.organizationId)
              .select("type")
              .lean();
            if (orgDoc && orgDoc.type !== portal) continue;
          }
          if (await verifyPassword(parsed.data.password, candidate.passwordHash)) {
            user = candidate;
            break;
          }
        }
        if (!user) {
          user = pool[0] ?? emailCandidates[0];
        }
      }
    }

    if (!user) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "This user account is deactivated." },
        { status: 403 }
      );
    }

    const passwordOk = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!passwordOk) {
      await recordAuditLog({
        organizationId: user.organizationId,
        actorUserId: user._id,
        actorRole: user.role,
        action: "LOGIN_FAILED",
        targetType: "User",
        targetId: String(user._id),
        details: "Invalid password attempt",
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    let organizationId: string | undefined;
    let organizationName: string | undefined;
    let organizationType: "COACHING_CENTRE" | "PRIVATE_TUTOR" | undefined;
    let rollNumber: string | undefined;

    if (user.role !== "PLATFORM_OWNER") {
      if (!user.organizationId) {
        return NextResponse.json(
          { error: "Account is not linked to an organization." },
          { status: 403 }
        );
      }
      const org = await Organization.findById(user.organizationId).lean();
      if (!org || org.status !== "ACTIVE") {
        const pendingHint =
          org?.status === "PENDING"
            ? org.paymentStatus === "PAID"
              ? "Your registration and payment are received. Your account is awaiting Platform Owner approval."
              : "Please complete the ₹1,000 monthly subscription payment and await Platform Owner approval."
            : `Organization account is ${org?.status ?? "UNAVAILABLE"}. Contact the Platform Owner.`;
        return NextResponse.json({ error: pendingHint }, { status: 403 });
      }
      organizationId = String(org._id);
      organizationName = org.name;
      organizationType = org.type;

      if (user.role === "STUDENT") {
        const stud = await Student.findOne({
          userId: user._id,
          organizationId: org._id,
        }).lean();
        if (!stud || !stud.isActive) {
          return NextResponse.json(
            { error: "Student profile is inactive." },
            { status: 403 }
          );
        }
        rollNumber = stud.rollNumber;
      }
    }

    if (portal === "STUDENT" && user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Student Login requires a valid Student email or Student ID account." },
        { status: 403 }
      );
    }
    if (
      portal === "COACHING_CENTRE" &&
      !(user.role === "ORG_ADMIN" && organizationType === "COACHING_CENTRE")
    ) {
      const hint =
        user.role === "ORG_ADMIN" && organizationType === "PRIVATE_TUTOR"
          ? "This is a Private Teacher account. Switch to the Private Teacher tab above to sign in."
          : "Please sign in with a Coaching Centre email or Admin ID.";
      return NextResponse.json({ error: hint }, { status: 403 });
    }
    if (
      portal === "PRIVATE_TUTOR" &&
      !(user.role === "ORG_ADMIN" && organizationType === "PRIVATE_TUTOR")
    ) {
      const hint =
        user.role === "ORG_ADMIN" && organizationType === "COACHING_CENTRE"
          ? "This is a Coaching Centre account. Switch to the Coaching Center tab above to sign in."
          : "Please sign in with a Private Tuition Teacher email or Admin ID.";
      return NextResponse.json({ error: hint }, { status: 403 });
    }
    if (portal === "OWNER" && user.role !== "PLATFORM_OWNER") {
      return NextResponse.json(
        { error: "Platform Owner credentials required." },
        { status: 403 }
      );
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = await signSessionToken({
      userId: String(user._id),
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      organizationId,
      organizationName,
      organizationType,
      sessionVersion: user.sessionVersion,
      rollNumber,
    });

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user._id,
      actorRole: user.role,
      action: "LOGIN_SUCCESS",
      targetType: "User",
      targetId: String(user._id),
      ipAddress: ip,
    });

    const redirectTo =
      user.role === "PLATFORM_OWNER"
        ? "/owner"
        : user.role === "ORG_ADMIN"
        ? "/org"
        : "/student";

    const response = NextResponse.json({
      user: {
        id: String(user._id),
        username: user.username,
        permanentId: user.permanentId || rollNumber || user.username.toUpperCase(),
        fullName: user.fullName,
        role: user.role,
        mustChangePassword: Boolean(user.mustChangePassword),
        organizationId,
        organizationName,
        organizationType,
        rollNumber,
      },
      redirectTo,
    });

    attachSessionCookie(response, token, req);
    return response;
  } catch (err) {
    console.error("[POST /api/auth/login] error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
