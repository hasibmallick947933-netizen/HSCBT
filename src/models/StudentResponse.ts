import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type QuestionPaletteStatus =
  | "NOT_VISITED"
  | "VISITED_UNANSWERED"
  | "ANSWERED"
  | "MARKED_REVIEW"
  | "ANSWERED_MARKED";

export interface IStudentResponse extends Document {
  organizationId: Types.ObjectId;
  attemptId: Types.ObjectId;
  examinationId: Types.ObjectId;
  studentUserId: Types.ObjectId;
  questionId: Types.ObjectId;
  selectedOptions: string[];
  numericalValue: number | null;
  status: QuestionPaletteStatus;
  timeSpentSeconds: number;
  visitedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const StudentResponseSchema = new Schema<IStudentResponse>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    attemptId: {
      type: Schema.Types.ObjectId,
      ref: "ExaminationAttempt",
      required: true,
      index: true,
    },
    examinationId: { type: Schema.Types.ObjectId, ref: "Examination", required: true },
    studentUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    questionId: { type: Schema.Types.ObjectId, ref: "Question", required: true },
    selectedOptions: { type: [String], default: [] },
    numericalValue: { type: Number, default: null },
    status: {
      type: String,
      enum: [
        "NOT_VISITED",
        "VISITED_UNANSWERED",
        "ANSWERED",
        "MARKED_REVIEW",
        "ANSWERED_MARKED",
      ],
      default: "NOT_VISITED",
    },
    timeSpentSeconds: { type: Number, default: 0, min: 0 },
    visitedAt: { type: Date },
  },
  { timestamps: true }
);

StudentResponseSchema.index({ attemptId: 1, questionId: 1 }, { unique: true });

export const StudentResponse: Model<IStudentResponse> =
  mongoose.models.StudentResponse ||
  mongoose.model<IStudentResponse>("StudentResponse", StudentResponseSchema);
