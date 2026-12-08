import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type DifficultyLevel = "Easy" | "Medium" | "Hard";
export type QuestionType = "SINGLE_MCQ" | "MULTI_MCQ" | "NUMERICAL";

export interface IQuestionOption {
  key: string;
  text: string;
  imageUrl?: string;
}

export interface IQuestion extends Document {
  organizationId: Types.ObjectId;
  bankId?: Types.ObjectId;
  subjectId?: Types.ObjectId;
  subjectName?: string;
  classId?: Types.ObjectId;
  className?: string;
  chapter?: string;
  difficulty: DifficultyLevel;
  type: QuestionType;
  prompt: string;
  imageUrl?: string;
  options: IQuestionOption[];
  correctOptions: string[];
  numericalAnswer?: {
    value: number;
    tolerance: number;
  };
  explanation?: string;
  positiveMarks: number;
  negativeMarks: number;
  unansweredMarks: number;
  sourceType: "MANUAL" | "OCR_REVIEWED";
  sourceFileId?: Types.ObjectId;
  isVerified: boolean;
  tags: string[];
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const OptionSchema = new Schema<IQuestionOption>(
  {
    key: { type: String, required: true, trim: true },
    text: { type: String, required: true },
    imageUrl: { type: String, trim: true },
  },
  { _id: false }
);

const QuestionSchema = new Schema<IQuestion>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    bankId: { type: Schema.Types.ObjectId, ref: "QuestionBank", index: true },
    subjectId: {
      type: Schema.Types.ObjectId,
      ref: "Subject",
      required: false,
      index: true,
    },
    subjectName: { type: String, default: "General", trim: true },
    classId: { type: Schema.Types.ObjectId, ref: "ClassModel", index: true },
    className: { type: String, trim: true },
    chapter: { type: String, default: "", trim: true, maxlength: 150, index: true },
    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      default: "Medium",
      index: true,
    },
    type: {
      type: String,
      enum: ["SINGLE_MCQ", "MULTI_MCQ", "NUMERICAL"],
      required: true,
      index: true,
    },
    prompt: { type: String, required: true },
    imageUrl: { type: String, trim: true },
    options: { type: [OptionSchema], default: [] },
    correctOptions: { type: [String], default: [] },
    numericalAnswer: {
      value: { type: Number },
      tolerance: { type: Number, default: 0.01 },
    },
    explanation: { type: String, default: "" },
    positiveMarks: { type: Number, default: 4, min: 0 },
    negativeMarks: { type: Number, default: 1, min: 0 },
    unansweredMarks: { type: Number, default: 0 },
    sourceType: {
      type: String,
      enum: ["MANUAL", "OCR_REVIEWED"],
      default: "MANUAL",
    },
    sourceFileId: { type: Schema.Types.ObjectId, ref: "UploadedFile" },
    isVerified: { type: Boolean, default: true },
    tags: { type: [String], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

QuestionSchema.index({ organizationId: 1, subjectId: 1, classId: 1, difficulty: 1 });
QuestionSchema.index({ organizationId: 1, createdAt: -1 });

export const Question: Model<IQuestion> =
  mongoose.models.Question || mongoose.model<IQuestion>("Question", QuestionSchema);
