import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, getServerSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Organization, Student, User } from "@/models";
import { computeSubscriptionSnapshot } from "@/lib/subscription";

export async function GET(req: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }

  await connectDB();
  const user = await User.findById(session.userId).lean();
  if (!user || !user.isActive || user.sessionVersion !== session.sessionVersion) {
    const res = NextResponse.json(
      { authenticated: false, error: "Session invalidated." },
      { status: 401 }
    );
    clearSessionCookie(res, req);
    return res;
  }

  let organization = null;
  let student = null;
  let subscription = null;
  if (user.organizationId) {
    const orgDoc = await Organization.findById(user.organizationId)
      .select(
        "orgCode adminCode type name logoUrl status maxStudentCapacity paymentStatus subscriptionPlan subscriptionAmountInr subscriptionStatus subscriptionStartDate subscriptionExpiryDate planPlaceholder"
      )
      .lean();
    if (orgDoc) {
      organization = orgDoc;
      subscription = computeSubscriptionSnapshot(orgDoc);
    }
  }
  if (user.role === "STUDENT") {
    student = await Student.findOne({ userId: user._id })
      .populate("classId", "name")
      .populate("batchIds", "name code")
      .populate("subjectIds", "name code")
      .lean();
  }

  return NextResponse.json({
    authenticated: true,
    serverNow: new Date().toISOString(),
    user: {
      id: String(user._id),
      username: user.username,
      permanentId: user.permanentId || student?.rollNumber || user.username.toUpperCase(),
      fullName: user.fullName,
      role: user.role,
      mustChangePassword: Boolean(user.mustChangePassword),
      organization,
      subscription,
      student,
    },
  });
}
