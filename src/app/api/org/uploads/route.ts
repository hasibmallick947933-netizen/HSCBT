import { NextRequest, NextResponse } from "next/server";
import { requireActiveSubscription, requireTenantSession } from "@/lib/tenant";
import { UploadedFile } from "@/models";
import { storeUploadedBuffer, validateUploadedFile } from "@/lib/storage";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const subError = requireActiveSubscription(guard.ctx);
  if (subError) return subError;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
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
      folder: `org-${guard.ctx.organizationId}`,
    });

    const doc = await UploadedFile.create({
      organizationId: guard.ctx.organizationId,
      originalName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      storageType: stored.storageType,
      storagePath: stored.storagePath,
      url: stored.url,
      publicId: stored.publicId,
      ocrStatus: "PENDING",
      uploadedBy: guard.ctx.session.userId,
    });

    return NextResponse.json({ file: doc }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/org/uploads] error:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
