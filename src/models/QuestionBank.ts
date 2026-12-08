import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IQuestionBank extends Document {
  organizationId: Types.ObjectId;
  name: string;
  description?: string;
  subjectId?: Types.ObjectId;
  classId?: Types.ObjectId;
  createdBy: Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const QuestionBankSchema = new Schema<IQuestionBank>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 500 },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", index: true },
    classId: { type: Schema.Types.ObjectId, ref: "ClassModel", index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const QuestionBank: Model<IQuestionBank> =
  mongoose.models.QuestionBank ||
  mongoose.model<IQuestionBank>("QuestionBank", QuestionBankSchema);
