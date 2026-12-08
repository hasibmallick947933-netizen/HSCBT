import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IBatch extends Document {
  organizationId: Types.ObjectId;
  classId: Types.ObjectId;
  name: string;
  code: string;
  academicYear: string;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BatchSchema = new Schema<IBatch>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    classId: {
      type: Schema.Types.ObjectId,
      ref: "ClassModel",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    code: { type: String, required: true, uppercase: true, trim: true, maxlength: 30 },
    academicYear: { type: String, default: "2026-27", trim: true },
    description: { type: String, trim: true, maxlength: 400 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

BatchSchema.index({ organizationId: 1, code: 1 }, { unique: true });

export const Batch: Model<IBatch> =
  mongoose.models.Batch || mongoose.model<IBatch>("Batch", BatchSchema);
