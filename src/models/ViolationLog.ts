import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type ViolationEventType =
  | "TAB_SWITCH"
  | "VISIBILITY_CHANGE"
  | "WINDOW_BLUR"
  | "FULLSCREEN_EXIT"
  | "RELOAD_ATTEMPT"
  | "PAGE_CLOSE"
  | "CONNECTION_LOSS"
  | "UNEXPECTED_TERMINATION";

export interface IViolationLog extends Document {
  organizationId: Types.ObjectId;
  studentUserId: Types.ObjectId;
  studentId: Types.ObjectId;
  examinationId: Types.ObjectId;
  attemptId: Types.ObjectId;
  eventType: ViolationEventType;
  classification: "DETECTED" | "SUSPECTED";
  eventTimestamp: Date;
  violationNumber: number;
  sessionId: string;
  actionTaken: "LOGGED" | "WARNING_ISSUED" | "AUTO_SUBMITTED";
  submissionReason?: string;
  details?: string;
  createdAt: Date;
}

const ViolationLogSchema = new Schema<IViolationLog>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    studentUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    examinationId: {
      type: Schema.Types.ObjectId,
      ref: "Examination",
      required: true,
      index: true,
    },
    attemptId: {
      type: Schema.Types.ObjectId,
      ref: "ExaminationAttempt",
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      enum: [
        "TAB_SWITCH",
        "VISIBILITY_CHANGE",
        "WINDOW_BLUR",
        "FULLSCREEN_EXIT",
        "RELOAD_ATTEMPT",
        "PAGE_CLOSE",
        "CONNECTION_LOSS",
        "UNEXPECTED_TERMINATION",
      ],
      required: true,
      index: true,
    },
    classification: {
      type: String,
      enum: ["DETECTED", "SUSPECTED"],
      required: true,
    },
    eventTimestamp: { type: Date, required: true, default: Date.now },
    violationNumber: { type: Number, required: true, min: 0 },
    sessionId: { type: String, required: true },
    actionTaken: {
      type: String,
      enum: ["LOGGED", "WARNING_ISSUED", "AUTO_SUBMITTED"],
      required: true,
    },
    submissionReason: { type: String, trim: true },
    details: { type: String, trim: true, maxlength: 400 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

ViolationLogSchema.index({ organizationId: 1, examinationId: 1, eventTimestamp: -1 });

export const ViolationLog: Model<IViolationLog> =
  mongoose.models.ViolationLog ||
  mongoose.model<IViolationLog>("ViolationLog", ViolationLogSchema);
