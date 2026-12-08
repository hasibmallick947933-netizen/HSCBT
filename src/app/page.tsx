import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { PlatformOwner } from "@/models";
import { ScrollStoryLanding } from "@/components/landing/scroll-story-landing";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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
    // defaults
  }

  return (
    <ScrollStoryLanding
      platformName={platformName}
      platformTagline={platformTagline}
      heroLogoUrl={platformLogoUrl || "/media/logo.png"}
    />
  );
}
