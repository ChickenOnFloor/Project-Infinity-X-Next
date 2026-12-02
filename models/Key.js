import mongoose from "mongoose";

const keySchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    plan: {
      type: String,
      required: true,
      // Legacy storage values map to Month, 3 Months, and Lifetime in lib/plans.js.
      enum: ["weekly", "monthly", "lifetime"],
      index: true,
    },
    status: {
      type: String,
      enum: ["unused", "used"],
      default: "unused",
      index: true,
    },
    assignedEmail: { type: String, default: null },
    assignedAt: { type: Date, default: null },
    // Leave provider IDs absent until a payment claims the key. Sparse
    // unique index still indexes `null`, so defaulting it to null makes every
    // unclaimed key conflict with the first one.
    gumroadSaleId: { type: String, unique: true, sparse: true },
    gumroadOrderNumber: { type: String, default: null },
    kelviqEventId: { type: String, unique: true, sparse: true },
    kelviqCheckoutSessionId: { type: String, default: null },
    deliveryEmailSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

keySchema.index({ plan: 1, status: 1 });

// In Next.js dev mode, this module can be re-evaluated on every hot reload.
// Re-registering the same Mongoose model throws "OverwriteModelError" —
// this guard reuses the existing model instead.
export default mongoose.models.Key || mongoose.model("Key", keySchema);
