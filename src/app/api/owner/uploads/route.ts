import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { UploadedFile } from "@/models";
import { storeUploadedBuffer, validateUploadedFile } from "@/lib/storage";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const auth = await requireRole(["PLATFORM_OWNER"]);
  if ("error" in auth) return auth.error;

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No image uploaded." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const validation = validateUploadedFile(file.type, file.size, buffer);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const stored = await storeUploadedBuffer({
    buffer,
    originalName: file.name,
    mimeType: file.type,
    folder: "examgrid-branding",
  });

  await connectDB();
  const doc = await UploadedFile.create({
    originalName: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
    storageType: stored.storageType,
    storagePath: stored.storagePath,
    url: stored.url,
    publicId: stored.publicId,
    ocrStatus: "NOT_APPLICABLE",
    uploadedBy: auth.session.userId,
  });

  return NextResponse.json({ file: doc }, { status: 201 });
}
