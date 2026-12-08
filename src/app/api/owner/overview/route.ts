import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import {
  Organization,
  Student,
  Examination,
  ExaminationAttempt,
  AuditLog,
} from "@/models";

export async function GET() {
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  await connectDB();
  const now = new Date();

  const [
    totalOrganizations,
    totalCoachingCentres,
    totalPrivateTutors,
    activeOrganizations,
    suspendedOrganizations,
    pendingOrganizations,
    totalStudents,
    exams,
    totalAttempts,
    recentLogs,
  ] = await Promise.all([
    Organization.countDocuments({}),
    Organization.countDocuments({ type: "COACHING_CENTRE" }),
    Organization.countDocuments({ type: "PRIVATE_TUTOR" }),
    Organization.countDocuments({ status: "ACTIVE" }),
    Organization.countDocuments({ status: "SUSPENDED" }),
    Organization.countDocuments({ status: "PENDING" }),
    Student.countDocuments({}),
    Examination.find({ status: { $ne: "ARCHIVED" } })
      .select("status startTime endTime organizationId title")
      .lean(),
    ExaminationAttempt.countDocuments({}),
    AuditLog.find({})
      .populate("actorUserId", "fullName username")
      .populate("organizationId", "name orgCode")
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
  ]);

  let liveExaminations = 0;
  let completedExaminations = 0;
  for (const ex of exams) {
    if (ex.status === "DRAFT") continue;
    const start = new Date(ex.startTime);
    const end = new Date(ex.endTime);
    if (now >= start && now <= end && ex.status !== "COMPLETED") {
      liveExaminations += 1;
    } else if (now > end || ex.status === "COMPLETED") {
      completedExaminations += 1;
    }
  }

  return NextResponse.json({
    serverNow: now.toISOString(),
    stats: {
      totalOrganizations,
      totalCoachingCentres,
      totalPrivateTutors,
      totalStudents,
      activeOrganizations,
      suspendedOrganizations,
      pendingOrganizations,
      totalExaminations: exams.length,
      liveExaminations,
      completedExaminations,
      totalAttempts,
    },
    recentLogs,
  });
}
