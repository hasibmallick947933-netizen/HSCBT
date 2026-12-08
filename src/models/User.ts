import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IUser extends Document {
  username: string;
  permanentId?: string;
  email?: string;
  passwordHash: string;
  role: "PLATFORM_OWNER" | "ORG_ADMIN" | "STUDENT";
  organizationId?: Types.ObjectId;
  fullName: string;
  isActive: boolean;
  mustChangePassword: boolean;
  sessionVersion: number;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 60,
    },
    permanentId: {
      type: String,
      trim: true,
      uppercase: true,
      sparse: true,
      unique: true,
    },
    email: { type: String, trim: true, lowercase: true, sparse: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["PLATFORM_OWNER", "ORG_ADMIN", "STUDENT"],
      required: true,
      index: true,
    },
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      index: true,
    },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    isActive: { type: Boolean, default: true, index: true },
    mustChangePassword: { type: Boolean, default: false },
    sessionVersion: { type: Number, default: 1 },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

UserSchema.index({ organizationId: 1, role: 1, isActive: 1 });

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
