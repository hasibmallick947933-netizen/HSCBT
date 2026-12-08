import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IExaminationAssignment extends Document {
  organizationId: Types.ObjectId;
  examinationId: Types.ObjectId;
  classIds: Types.ObjectId[];
  batchIds: Types.ObjectId[];
  studentIds: Types.ObjectId[];
  assignAllOrgStudents: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ExaminationAssignmentSchema = new Schema<IExaminationAssignment>(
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
      unique: true,
      index: true,
    },
    classIds: [{ type: Schema.Types.ObjectId, ref: "ClassModel", index: true }],
    batchIds: [{ type: Schema.Types.ObjectId, ref: "Batch", index: true }],
    studentIds: [{ type: Schema.Types.ObjectId, ref: "Student", index: true }],
    assignAllOrgStudents: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ExaminationAssignmentSchema.index({ organizationId: 1, classIds: 1 });
ExaminationAssignmentSchema.index({ organizationId: 1, batchIds: 1 });

export const ExaminationAssignment: Model<IExaminationAssignment> =
  mongoose.models.ExaminationAssignment ||
  mongoose.model<IExaminationAssignment>(
    "ExaminationAssignment",
    ExaminationAssignmentSchema
  );
