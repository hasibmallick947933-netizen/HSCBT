import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Convenience alias for `/admin` that routes signed-in users to their portal
 * (`/owner`, `/org`, or `/student`) or `/login` when unauthenticated.
 */
export default async function AdminRedirectPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role === "PLATFORM_OWNER") {
    redirect("/owner");
  }
  if (session.role === "ORG_ADMIN") {
    redirect("/org");
  }
  redirect("/student");
}
