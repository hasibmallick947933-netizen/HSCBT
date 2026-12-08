import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IStudent extends Document {
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  fullName: string;
  rollNumber: string;
  classId: Types.ObjectId;
  batchIds: Types.ObjectId[];
  subjectIds: Types.ObjectId[];
  phone?: string;
  guardianPhone?: string;
  guardianName?: string;
  remarks?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const StudentSchema = new Schema<IStudent>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    rollNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 64,
    },
    classId: {
      type: Schema.Types.ObjectId,
      ref: "ClassModel",
      required: true,
      index: true,
    },
    batchIds: [{ type: Schema.Types.ObjectId, ref: "Batch", index: true }],
    subjectIds: [{ type: Schema.Types.ObjectId, ref: "Subject", index: true }],
    phone: { type: String, trim: true, maxlength: 20 },
    guardianPhone: { type: String, trim: true, maxlength: 20 },
    guardianName: { type: String, trim: true, maxlength: 120 },
    remarks: { type: String, trim: true, maxlength: 500 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

StudentSchema.index({ rollNumber: 1 }, { unique: true });
StudentSchema.index({ organizationId: 1, classId: 1, batchIds: 1 });

export const Student: Model<IStudent> =
  mongoose.models.Student || mongoose.model<IStudent>("Student", StudentSchema);
