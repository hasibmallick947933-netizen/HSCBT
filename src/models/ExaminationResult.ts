import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface ISubjectScoreBreakdown {
  subjectId: Types.ObjectId;
  subjectName: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  positiveMarks: number;
  negativeMarks: number;
  score: number;
  maxScore: number;
  accuracy: number;
}

export interface IQuestionEvaluation {
  questionId: Types.ObjectId;
  subjectName: string;
  questionType: string;
  selectedOptions: string[];
  numericalValue: number | null;
  correctOptions: string[];
  numericalAnswer?: { value: number; tolerance: number };
  isCorrect: boolean;
  isUnanswered: boolean;
  marksAwarded: number;
  maxMarks: number;
}

export interface IExaminationResult extends Document {
  organizationId: Types.ObjectId;
  attemptId: Types.ObjectId;
  examinationId: Types.ObjectId;
  studentUserId: Types.ObjectId;
  studentId: Types.ObjectId;
  attemptNumber: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  positiveMarks: number;
  negativeMarks: number;
  totalScore: number;
  maxScore: number;
  percentage: number;
  accuracy: number;
  subjectBreakdown: ISubjectScoreBreakdown[];
  questionResults: IQuestionEvaluation[];
  evaluatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SubjectBreakdownSchema = new Schema<ISubjectScoreBreakdown>(
  {
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    subjectName: { type: String, required: true },
    totalQuestions: { type: Number, required: true },
    correctCount: { type: Number, required: true },
    incorrectCount: { type: Number, required: true },
    unansweredCount: { type: Number, required: true },
    positiveMarks: { type: Number, required: true },
    negativeMarks: { type: Number, required: true },
    score: { type: Number, required: true },
    maxScore: { type: Number, required: true },
    accuracy: { type: Number, required: true },
  },
  { _id: false }
);

const QuestionResultSchema = new Schema<IQuestionEvaluation>(
  {
    questionId: { type: Schema.Types.ObjectId, ref: "Question", required: true },
    subjectName: { type: String, required: true },
    questionType: { type: String, required: true },
    selectedOptions: { type: [String], default: [] },
    numericalValue: { type: Number, default: null },
    correctOptions: { type: [String], default: [] },
    numericalAnswer: { value: { type: Number }, tolerance: { type: Number } },
    isCorrect: { type: Boolean, required: true },
    isUnanswered: { type: Boolean, required: true },
    marksAwarded: { type: Number, required: true },
    maxMarks: { type: Number, required: true },
  },
  { _id: false }
);

const ExaminationResultSchema = new Schema<IExaminationResult>(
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
      unique: true,
      index: true,
    },
    examinationId: {
      type: Schema.Types.ObjectId,
      ref: "Examination",
      required: true,
      index: true,
    },
    studentUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    attemptNumber: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    correctCount: { type: Number, required: true },
    incorrectCount: { type: Number, required: true },
    unansweredCount: { type: Number, required: true },
    positiveMarks: { type: Number, required: true },
    negativeMarks: { type: Number, required: true },
    totalScore: { type: Number, required: true, index: true },
    maxScore: { type: Number, required: true },
    percentage: { type: Number, required: true },
    accuracy: { type: Number, required: true },
    subjectBreakdown: { type: [SubjectBreakdownSchema], default: [] },
    questionResults: { type: [QuestionResultSchema], default: [] },
    evaluatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

ExaminationResultSchema.index({ organizationId: 1, examinationId: 1, totalScore: -1 });

export const ExaminationResult: Model<IExaminationResult> =
  mongoose.models.ExaminationResult ||
  mongoose.model<IExaminationResult>("ExaminationResult", ExaminationResultSchema);
