import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { PlatformOwner } from "@/models";

export async function GET() {
  try {
    await connectDB();
    const owner = await PlatformOwner.findOne({})
      .select("platformName platformTagline platformLogoUrl primaryColor accentColor")
      .lean();
    return NextResponse.json({
      branding: owner ?? {
        platformName: "ExamGrid",
        platformTagline: "Multi-Tenant CBT Examination Platform",
        primaryColor: "#0b1b3d",
        accentColor: "#2563eb",
      },
    });
  } catch {
    return NextResponse.json({
      branding: {
        platformName: "ExamGrid",
        platformTagline: "Multi-Tenant CBT Examination Platform",
        primaryColor: "#0b1b3d",
        accentColor: "#2563eb",
      },
    });
  }
}
