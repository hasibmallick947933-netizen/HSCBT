import * as React from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models";
import { OrgShell } from "@/components/org/org-shell";

export const dynamic = "force-dynamic";

export default async function OrgLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();
  if (!session) redirect("/login?next=/org");
  if (session.role !== "ORG_ADMIN" || !session.organizationId) {
    redirect(session.role === "PLATFORM_OWNER" ? "/owner" : "/student");
  }

  let orgName = session.organizationName ?? "Organization";
  let orgCode = "";
  let orgType = session.organizationType ?? "COACHING_CENTRE";
  let orgLogoUrl: string | undefined;

  try {
    await connectDB();
    const org = await Organization.findById(session.organizationId)
      .select("name orgCode type logoUrl status")
      .lean();
    if (!org || org.status !== "ACTIVE") {
      redirect("/login");
    }
    orgName = org.name;
    orgCode = org.orgCode;
    orgType = org.type;
    orgLogoUrl = org.logoUrl;
  } catch {
    // fallback
  }

  return (
    <OrgShell
      orgName={orgName}
      orgCode={orgCode}
      orgType={orgType}
      orgLogoUrl={orgLogoUrl}
      adminName={session.fullName}
      adminUsername={session.username}
    >
      {children}
    </OrgShell>
  );
}
