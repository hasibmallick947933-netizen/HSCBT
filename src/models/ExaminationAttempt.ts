import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type AttemptStatus =
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "AUTO_SUBMITTED"
  | "TERMINATED_VIOLATION"
  | "INTERRUPTED";

export interface IAttemptQuestionOrder {
  sectionName: string;
  subjectId: Types.ObjectId;
  subjectName: string;
  questionId: Types.ObjectId;
  orderIndex: number;
}

export interface IExaminationAttempt extends Document {
  organizationId: Types.ObjectId;
  examinationId: Types.ObjectId;
  studentUserId: Types.ObjectId;
  studentId: Types.ObjectId;
  attemptNumber: number;
  status: AttemptStatus;
  startedAt: Date;
  serverDeadlineAt: Date;
  submittedAt?: Date;
  submissionReason?: string;
  browserSessionId: string;
  lastHeartbeatAt: Date;
  connectionStatus: "ONLINE" | "OFFLINE";
  violationCount: number;
  tabSwitchCount: number;
  focusLossCount: number;
  fullscreenExitCount: number;
  reloadAttemptCount: number;
  questionOrder: IAttemptQuestionOrder[];
  createdAt: Date;
  updatedAt: Date;
}

const QuestionOrderSchema = new Schema<IAttemptQuestionOrder>(
  {
    sectionName: { type: String, required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    subjectName: { type: String, required: true },
    questionId: { type: Schema.Types.ObjectId, ref: "Question", required: true },
    orderIndex: { type: Number, required: true },
  },
  { _id: false }
);

const ExaminationAttemptSchema = new Schema<IExaminationAttempt>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    examinationId: {
      type: Schema.Types.ObjectId,
      ref: "Examination",
      required: true,
      index: true,
    },
    studentUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },
    attemptNumber: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: [
        "IN_PROGRESS",
        "SUBMITTED",
        "AUTO_SUBMITTED",
        "TERMINATED_VIOLATION",
        "INTERRUPTED",
      ],
      default: "IN_PROGRESS",
      index: true,
    },
    startedAt: { type: Date, required: true, default: Date.now },
    serverDeadlineAt: { type: Date, required: true, index: true },
    submittedAt: { type: Date },
    submissionReason: { type: String, trim: true },
    browserSessionId: { type: String, required: true },
    lastHeartbeatAt: { type: Date, default: Date.now },
    connectionStatus: {
      type: String,
      enum: ["ONLINE", "OFFLINE"],
      default: "ONLINE",
    },
    violationCount: { type: Number, default: 0 },
    tabSwitchCount: { type: Number, default: 0 },
    focusLossCount: { type: Number, default: 0 },
    fullscreenExitCount: { type: Number, default: 0 },
    reloadAttemptCount: { type: Number, default: 0 },
    questionOrder: { type: [QuestionOrderSchema], default: [] },
  },
  { timestamps: true }
);

ExaminationAttemptSchema.index(
  { examinationId: 1, studentUserId: 1, attemptNumber: 1 },
  { unique: true }
);
ExaminationAttemptSchema.index({ organizationId: 1, examinationId: 1, status: 1 });

export const ExaminationAttempt: Model<IExaminationAttempt> =
  mongoose.models.ExaminationAttempt ||
  mongoose.model<IExaminationAttempt>("ExaminationAttempt", ExaminationAttemptSchema);
