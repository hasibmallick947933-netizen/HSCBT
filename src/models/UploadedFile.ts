import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IUploadedFile extends Document {
  organizationId?: Types.ObjectId;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageType: "CLOUDINARY" | "LOCAL";
  storagePath?: string;
  url: string;
  publicId?: string;
  ocrStatus: "NOT_APPLICABLE" | "PENDING" | "PROCESSED" | "FAILED";
  extractedText?: string;
  uploadedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const UploadedFileSchema = new Schema<IUploadedFile>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      index: true,
    },
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storageType: { type: String, enum: ["CLOUDINARY", "LOCAL"], required: true },
    storagePath: { type: String },
    url: { type: String, required: true },
    publicId: { type: String },
    ocrStatus: {
      type: String,
      enum: ["NOT_APPLICABLE", "PENDING", "PROCESSED", "FAILED"],
      default: "NOT_APPLICABLE",
    },
    extractedText: { type: String },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export const UploadedFile: Model<IUploadedFile> =
  mongoose.models.UploadedFile ||
  mongoose.model<IUploadedFile>("UploadedFile", UploadedFileSchema);
