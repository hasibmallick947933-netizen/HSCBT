import * as React from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { PlatformOwner } from "@/models";
import { TutorPortalGateway } from "@/components/auth/tutor-portal-gateway";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Register or Login as a Tutor",
  description:
    "Choose Coaching Centre or Private Tuition Teacher to sign in with your permanent Admin ID or register a new organization.",
};

export default async function TutorGatewayPage() {
  const session = await getServerSession();
  if (session) {
    if (session.role === "PLATFORM_OWNER") redirect("/owner");
    if (session.role === "ORG_ADMIN") redirect("/org");
    redirect("/student");
  }

  let platformName = "HSCBT";
  let platformTagline = "Secure Online Testing Platform";
  let platformLogoUrl: string | undefined;

  try {
    await connectDB();
    const owner = await PlatformOwner.findOne({})
      .select("platformName platformTagline platformLogoUrl")
      .lean();
    if (owner) {
      platformName = owner.platformName;
      platformTagline = owner.platformTagline;
      platformLogoUrl = owner.platformLogoUrl;
    }
  } catch {
    // fallback to defaults
  }

  return (
    <main id="main-content" className="min-h-screen w-full flex flex-col bg-[#F4F8F7]">
      <React.Suspense
        fallback={
          <div className="flex-1 w-full bg-[#F4F8F7] animate-pulse p-8" />
        }
      >
        <TutorPortalGateway
          platformName={platformName}
          platformTagline={platformTagline}
          platformLogoUrl={platformLogoUrl || "/media/logo.png"}
          isDev={process.env.NODE_ENV !== "production"}
          defaultAction="REGISTER"
        />
      </React.Suspense>
    </main>
  );
}
