import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type ExamTemplateType = "NEET" | "JEE_MAIN" | "JEE_ADVANCED" | "CUSTOM";
export type ExamStatus = "DRAFT" | "SCHEDULED" | "LIVE" | "COMPLETED" | "ARCHIVED";
export type ViolationPolicy =
  | "SUBMIT_AFTER_1"
  | "SUBMIT_AFTER_2"
  | "SUBMIT_AFTER_3"
  | "WARNING_ONLY";

export interface IQuestionMarkOverride {
  questionId: Types.ObjectId;
  positiveMarks: number;
  negativeMarks: number;
  unansweredMarks: number;
}

export interface IExamSectionConfig {
  name: string;
  subjectId: Types.ObjectId;
  subjectName: string;
  questionIds: Types.ObjectId[];
  defaultPositiveMarks: number;
  defaultNegativeMarks: number;
  defaultUnansweredMarks: number;
  questionOverrides: IQuestionMarkOverride[];
}

export interface IExamination extends Document {
  organizationId: Types.ObjectId;
  title: string;
  description?: string;
  instructions?: string;
  examCategory: string;
  templateType: ExamTemplateType;
  classIds: Types.ObjectId[];
  batchIds: Types.ObjectId[];
  subjectIds: Types.ObjectId[];
  sections: IExamSectionConfig[];
  totalQuestions: number;
  totalMarks: number;
  startTime: Date;
  endTime: Date;
  durationMinutes: number;
  lateEntryAllowed: boolean;
  lateEntryMinutes: number;
  maxAttempts: number; // 0 = unlimited, 1 = one attempt, N = limited
  violationPolicy: ViolationPolicy;
  resultsPublished: boolean;
  shuffleQuestions: boolean;
  status: ExamStatus;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const OverrideSchema = new Schema<IQuestionMarkOverride>(
  {
    questionId: { type: Schema.Types.ObjectId, ref: "Question", required: true },
    positiveMarks: { type: Number, required: true },
    negativeMarks: { type: Number, required: true },
    unansweredMarks: { type: Number, required: true },
  },
  { _id: false }
);

const ExamSectionSchema = new Schema<IExamSectionConfig>(
  {
    name: { type: String, required: true, trim: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    subjectName: { type: String, required: true, trim: true },
    questionIds: [{ type: Schema.Types.ObjectId, ref: "Question" }],
    defaultPositiveMarks: { type: Number, default: 4 },
    defaultNegativeMarks: { type: Number, default: 1 },
    defaultUnansweredMarks: { type: Number, default: 0 },
    questionOverrides: { type: [OverrideSchema], default: [] },
  },
  { _id: true }
);

const ExaminationSchema = new Schema<IExamination>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, trim: true, maxlength: 1500 },
    instructions: { type: String, trim: true, maxlength: 3000 },
    examCategory: { type: String, default: "Unit Test", trim: true },
    templateType: {
      type: String,
      enum: ["NEET", "JEE_MAIN", "JEE_ADVANCED", "CUSTOM"],
      default: "CUSTOM",
    },
    classIds: [{ type: Schema.Types.ObjectId, ref: "ClassModel", index: true }],
    batchIds: [{ type: Schema.Types.ObjectId, ref: "Batch", index: true }],
    subjectIds: [{ type: Schema.Types.ObjectId, ref: "Subject", index: true }],
    sections: { type: [ExamSectionSchema], default: [] },
    totalQuestions: { type: Number, default: 0 },
    totalMarks: { type: Number, default: 0 },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true, index: true },
    durationMinutes: { type: Number, required: true, min: 1, max: 600 },
    lateEntryAllowed: { type: Boolean, default: true },
    lateEntryMinutes: { type: Number, default: 15, min: 0 },
    maxAttempts: { type: Number, default: 1, min: 0 },
    // Strict mode default per specification Section 10: submit after 1st tab-switch violation
    violationPolicy: {
      type: String,
      enum: ["SUBMIT_AFTER_1", "SUBMIT_AFTER_2", "SUBMIT_AFTER_3", "WARNING_ONLY"],
      default: "SUBMIT_AFTER_1",
    },
    resultsPublished: { type: Boolean, default: false, index: true },
    shuffleQuestions: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["DRAFT", "SCHEDULED", "LIVE", "COMPLETED", "ARCHIVED"],
      default: "DRAFT",
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

ExaminationSchema.index({ organizationId: 1, status: 1, startTime: 1 });

export const Examination: Model<IExamination> =
  mongoose.models.Examination ||
  mongoose.model<IExamination>("Examination", ExaminationSchema);
