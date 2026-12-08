import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IPaymentRecord extends Document {
  organizationId: Types.ObjectId;
  planName: string;
  amountInr: number;
  currency: string;
  billingCycle: string;
  assignedCapacity: number;
  status: "PAID" | "UNPAID" | "TRIAL";
  periodStart?: Date;
  periodEnd?: Date;
  gatewayProvider: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  paymentReference?: string;
  paymentMethodPlaceholder: string;
  notes?: string;
  recordedBy?: Types.ObjectId;
  recordedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentRecordSchema = new Schema<IPaymentRecord>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    planName: { type: String, default: "Monthly SaaS Plan (₹1,000/month)", trim: true },
    amountInr: { type: Number, default: 1000, min: 0 },
    currency: { type: String, default: "INR", trim: true },
    billingCycle: { type: String, default: "MONTHLY", trim: true },
    assignedCapacity: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ["PAID", "UNPAID", "TRIAL"],
      default: "TRIAL",
    },
    periodStart: { type: Date },
    periodEnd: { type: Date },
    gatewayProvider: {
      type: String,
      default: "HSCBT_MODULAR_GATEWAY",
      trim: true,
    },
    gatewayOrderId: { type: String, trim: true },
    gatewayPaymentId: { type: String, trim: true },
    paymentReference: { type: String, trim: true },
    paymentMethodPlaceholder: {
      type: String,
      default: "HSCBT Monthly Subscription Checkout (Gateway-Ready)",
    },
    notes: { type: String, trim: true, maxlength: 500 },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User" },
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const PaymentRecord: Model<IPaymentRecord> =
  mongoose.models.PaymentRecord ||
  mongoose.model<IPaymentRecord>("PaymentRecord", PaymentRecordSchema);
