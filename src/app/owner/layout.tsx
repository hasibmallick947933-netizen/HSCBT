import * as React from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { PlatformOwner } from "@/models";
import { OwnerShell } from "@/components/owner/owner-shell";

export const dynamic = "force-dynamic";

export default async function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();
  if (!session) redirect("/login?next=/owner");
  if (session.role !== "PLATFORM_OWNER") {
    redirect(session.role === "ORG_ADMIN" ? "/org" : "/student");
  }

  let platformName = "ExamGrid";
  let platformLogoUrl: string | undefined;
  try {
    await connectDB();
    const owner = await PlatformOwner.findOne({ userId: session.userId })
      .select("platformName platformLogoUrl")
      .lean();
    if (owner) {
      platformName = owner.platformName;
      platformLogoUrl = owner.platformLogoUrl;
    }
  } catch {
    // defaults
  }

  return (
    <React.Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading...</div>}>
      <OwnerShell
        ownerName={session.fullName}
        ownerUsername={session.username}
        platformName={platformName}
        platformLogoUrl={platformLogoUrl}
      >
        {children}
      </OwnerShell>
    </React.Suspense>
  );
}
