import * as React from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();
  if (!session) redirect("/login?next=/student");
  if (session.role !== "STUDENT") {
    redirect(session.role === "PLATFORM_OWNER" ? "/owner" : "/org");
  }
  return <>{children}</>;
}
