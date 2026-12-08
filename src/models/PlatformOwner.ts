import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IPlatformOwner extends Document {
  userId: Types.ObjectId;
  displayName: string;
  contactEmail: string;
  contactPhone?: string;
  platformName: string;
  platformTagline: string;
  platformLogoUrl?: string;
  primaryColor: string;
  accentColor: string;
  createdAt: Date;
  updatedAt: Date;
}

const PlatformOwnerSchema = new Schema<IPlatformOwner>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    displayName: { type: String, required: true, trim: true },
    contactEmail: { type: String, required: true, trim: true, lowercase: true },
    contactPhone: { type: String, trim: true },
    platformName: { type: String, default: "ExamGrid", trim: true },
    platformTagline: {
      type: String,
      default: "Multi-Tenant CBT Examination Platform",
      trim: true,
    },
    platformLogoUrl: { type: String, trim: true },
    primaryColor: { type: String, default: "#0b1b3d" },
    accentColor: { type: String, default: "#2563eb" },
  },
  { timestamps: true }
);

export const PlatformOwner: Model<IPlatformOwner> =
  mongoose.models.PlatformOwner ||
  mongoose.model<IPlatformOwner>("PlatformOwner", PlatformOwnerSchema);
