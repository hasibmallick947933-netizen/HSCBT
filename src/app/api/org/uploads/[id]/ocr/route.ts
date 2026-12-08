import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { requireTenantSession } from "@/lib/tenant";
import { UploadedFile } from "@/models";
import { parseExtractedTextToDrafts } from "@/lib/ocr-parser";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();
  const guard = await requireTenantSession(["ORG_ADMIN"]);
  if ("error" in guard) return guard.error;

  const { id } = await context.params;
  const fileDoc = await UploadedFile.findOne({
    _id: id,
    organizationId: guard.ctx.organizationId,
  });
  if (!fileDoc) {
    return NextResponse.json({ error: "Uploaded file not found." }, { status: 404 });
  }

  let body: { defaultSubjectName?: string; clientExtractedText?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  try {
    let rawText = (body.clientExtractedText ?? "").trim();

    if (!rawText) {
      let buffer: Buffer;
      if (fileDoc.storageType === "LOCAL" && fileDoc.storagePath) {
        buffer = await fs.readFile(
          path.join(process.cwd(), "uploads", path.basename(fileDoc.storagePath))
        );
      } else {
        const resp = await fetch(fileDoc.url);
        if (!resp.ok) throw new Error("Unable to fetch stored file.");
        buffer = Buffer.from(await resp.arrayBuffer());
      }

      if (fileDoc.mimeType === "application/pdf") {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        const pdf = await pdfjs.getDocument({
          data: new Uint8Array(buffer),
          useSystemFonts: true,
        }).promise;
        const pageTexts: string[] = [];
        for (let p = 1; p <= Math.min(pdf.numPages, 25); p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          const line = content.items
            .map((item) => ("str" in item ? item.str : ""))
            .join(" ");
          if (line.trim()) pageTexts.push(line.trim());
        }
        rawText = pageTexts.join("\n\n");
      } else {
        const { createWorker } = await import("tesseract.js");
        const worker = await createWorker("eng");
        try {
          const { data } = await worker.recognize(buffer);
          rawText = data.text ?? "";
        } finally {
          await worker.terminate();
        }
      }
    }

    const drafts = parseExtractedTextToDrafts(
      rawText,
      body.defaultSubjectName || "General"
    );
    fileDoc.ocrStatus = rawText ? "PROCESSED" : "PENDING";
    fileDoc.extractedText = rawText;
    await fileDoc.save();

    return NextResponse.json({
      fileId: String(fileDoc._id),
      rawText,
      needsClientOcr: !rawText && fileDoc.mimeType === "application/pdf",
      drafts,
    });
  } catch (err) {
    fileDoc.ocrStatus = "FAILED";
    await fileDoc.save();
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "OCR failed. Edit or paste text manually in the review panel.",
      },
      { status: 500 }
    );
  }
}
