import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IClassModel extends Document {
  organizationId: Types.ObjectId;
  name: string;
  order: number;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ClassSchema = new Schema<IClassModel>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    order: { type: Number, default: 0 },
    description: { type: String, trim: true, maxlength: 300 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

ClassSchema.index({ organizationId: 1, name: 1 }, { unique: true });

export const ClassModel: Model<IClassModel> =
  mongoose.models.ClassModel ||
  mongoose.model<IClassModel>("ClassModel", ClassSchema, "classes");
