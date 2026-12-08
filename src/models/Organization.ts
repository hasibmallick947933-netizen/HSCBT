import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type OrganizationType = "COACHING_CENTRE" | "PRIVATE_TUTOR";
export type OrganizationStatus = "ACTIVE" | "DEACTIVATED" | "SUSPENDED" | "PENDING";
export type OrgPaymentStatus = "PAID" | "UNPAID" | "TRIAL";
export type SubscriptionStatus =
  | "ACTIVE"
  | "EXPIRED"
  | "PENDING_PAYMENT"
  | "PENDING_APPROVAL"
  | "CANCELLED";

export interface IOrganization extends Document {
  orgCode: string;
  adminCode?: string;
  type: OrganizationType;
  name: string;
  logoUrl?: string;
  ownerName: string;
  email: string;
  phone: string;
  address?: string;
  teachingExperience?: string;
  classesTaught: string[];
  subjectsTaught: string[];
  currentStudentCount: number;
  maxStudentCapacity: number;
  status: OrganizationStatus;
  paymentStatus: OrgPaymentStatus;
  subscriptionPlan: string;
  subscriptionAmountInr: number;
  subscriptionStatus: SubscriptionStatus;
  subscriptionStartDate?: Date;
  subscriptionExpiryDate?: Date;
  planPlaceholder: string;
  paymentReference?: string;
  approvedAt?: Date;
  approvedBy?: Types.ObjectId;
  rejectionReason?: string;
  adminUserId?: Types.ObjectId;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const OrganizationSchema = new Schema<IOrganization>(
  {
    orgCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    adminCode: {
      type: String,
      uppercase: true,
      trim: true,
      sparse: true,
      unique: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["COACHING_CENTRE", "PRIVATE_TUTOR"],
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    logoUrl: { type: String, trim: true },
    ownerName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    address: { type: String, trim: true, maxlength: 400 },
    teachingExperience: { type: String, trim: true, maxlength: 120 },
    classesTaught: [{ type: String, trim: true, maxlength: 80 }],
    subjectsTaught: [{ type: String, trim: true, maxlength: 80 }],
    currentStudentCount: { type: Number, default: 0, min: 0 },
    maxStudentCapacity: { type: Number, required: true, min: 1, default: 100 },
    status: {
      type: String,
      enum: ["ACTIVE", "DEACTIVATED", "SUSPENDED", "PENDING"],
      default: "ACTIVE",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["PAID", "UNPAID", "TRIAL"],
      default: "TRIAL",
      index: true,
    },
    subscriptionPlan: {
      type: String,
      default: "MONTHLY_1000",
      trim: true,
    },
    subscriptionAmountInr: {
      type: Number,
      default: 1000,
      min: 0,
    },
    subscriptionStatus: {
      type: String,
      enum: ["ACTIVE", "EXPIRED", "PENDING_PAYMENT", "PENDING_APPROVAL", "CANCELLED"],
      default: "ACTIVE",
      index: true,
    },
    subscriptionStartDate: { type: Date },
    subscriptionExpiryDate: { type: Date, index: true },
    planPlaceholder: {
      type: String,
      default: "Monthly SaaS Plan (₹1,000/month)",
      trim: true,
    },
    paymentReference: { type: String, trim: true },
    approvedAt: { type: Date },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    rejectionReason: { type: String, trim: true, maxlength: 400 },
    adminUserId: { type: Schema.Types.ObjectId, ref: "User" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

OrganizationSchema.index({ type: 1, status: 1 });
OrganizationSchema.index({ name: "text", ownerName: "text", orgCode: "text" });

export const Organization: Model<IOrganization> =
  mongoose.models.Organization ||
  mongoose.model<IOrganization>("Organization", OrganizationSchema);
