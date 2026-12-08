import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IOrganizationSetting extends Document {
  organizationId: Types.ObjectId;
  onboardingCompleted: boolean;
  defaultStrictTabPolicy: boolean;
  defaultViolationPolicy:
    | "SUBMIT_AFTER_1"
    | "SUBMIT_AFTER_2"
    | "SUBMIT_AFTER_3"
    | "WARNING_ONLY";
  timezone: string;
  tagline?: string;
  createdAt: Date;
  updatedAt: Date;
}

const OrganizationSettingSchema = new Schema<IOrganizationSetting>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      unique: true,
      index: true,
    },
    onboardingCompleted: { type: Boolean, default: false },
    defaultStrictTabPolicy: { type: Boolean, default: true },
    defaultViolationPolicy: {
      type: String,
      enum: ["SUBMIT_AFTER_1", "SUBMIT_AFTER_2", "SUBMIT_AFTER_3", "WARNING_ONLY"],
      default: "SUBMIT_AFTER_1",
    },
    timezone: { type: String, default: "Asia/Kolkata" },
    tagline: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

export const OrganizationSetting: Model<IOrganizationSetting> =
  mongoose.models.OrganizationSetting ||
  mongoose.model<IOrganizationSetting>(
    "OrganizationSetting",
    OrganizationSettingSchema
  );
