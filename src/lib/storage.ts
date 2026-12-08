import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { v2 as cloudinary } from "cloudinary";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024;

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export function validateUploadedFile(
  mimeType: string,
  sizeBytes: number,
  buffer: Buffer
): { valid: true } | { valid: false; error: string } {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      valid: false,
      error: "Unsupported file type. Only PDF, JPG, JPEG, PNG, and WebP files are allowed.",
    };
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: "File size must be between 1 byte and 15 MB." };
  }

  if (mimeType === "application/pdf") {
    if (buffer.subarray(0, 4).toString("ascii") !== "%PDF") {
      return { valid: false, error: "File content does not match PDF signature." };
    }
  } else if (mimeType === "image/png") {
    if (![0x89, 0x50, 0x4e, 0x47].every((b, idx) => buffer[idx] === b)) {
      return { valid: false, error: "File content does not match PNG signature." };
    }
  } else if (mimeType === "image/jpeg" || mimeType === "image/jpg") {
    if (buffer[0] !== 0xff || buffer[1] !== 0xd8) {
      return { valid: false, error: "File content does not match JPEG signature." };
    }
  } else if (mimeType === "image/webp") {
    if (
      buffer.subarray(0, 4).toString("ascii") !== "RIFF" ||
      buffer.subarray(8, 12).toString("ascii") !== "WEBP"
    ) {
      return { valid: false, error: "File content does not match WebP signature." };
    }
  }

  return { valid: true };
}

export async function storeUploadedBuffer(params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  folder?: string;
}): Promise<{
  storageType: "CLOUDINARY" | "LOCAL";
  url: string;
  storagePath?: string;
  publicId?: string;
}> {
  const { buffer, originalName, mimeType, folder = "cbt-saas-uploads" } = params;

  if (isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });

    const resourceType = mimeType === "application/pdf" ? "raw" : "image";
    const uploaded = await new Promise<{ secure_url: string; public_id: string }>(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder, resource_type: resourceType, use_filename: false, unique_filename: true },
          (error, result) => {
            if (error || !result) reject(error ?? new Error("Cloudinary upload failed"));
            else resolve({ secure_url: result.secure_url, public_id: result.public_id });
          }
        );
        stream.end(buffer);
      }
    );

    return {
      storageType: "CLOUDINARY",
      url: uploaded.secure_url,
      publicId: uploaded.public_id,
    };
  }

  const uploadsDir = path.join(process.cwd(), "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });
  const ext = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, "") || ".bin";
  const safeName = `${Date.now()}-${crypto.randomBytes(10).toString("hex")}${ext}`;
  await fs.writeFile(path.join(uploadsDir, safeName), buffer);

  return {
    storageType: "LOCAL",
    storagePath: safeName,
    url: `/api/files/${safeName}`,
  };
}
