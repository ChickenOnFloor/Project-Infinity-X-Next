import mongoose from "mongoose";

const kelviqEventSchema = new mongoose.Schema({
  checkoutSessionId: { type: String, required: true, unique: true },
  eventId: { type: String, required: true, index: true },
  plan: { type: String, required: true },
  status: { type: String, enum: ["processing", "failed", "delivered"], required: true, index: true },
  buyerEmail: { type: String, default: null, index: true },
  amount: { type: String, default: null },
  currency: { type: String, default: null },
  purchasedAt: { type: Date, default: null, index: true },
  // FlowAuth keys are credentials. Store authenticated encryption at rest;
  // never log the key or return it from non-admin endpoints.
  flowAuthKeyEncrypted: { type: String, default: null },
  keyIssuedAt: { type: Date, default: null },
  emailDeliveredAt: { type: Date, default: null },
  lockExpiresAt: { type: Date, required: true },
  deliveredAt: { type: Date, default: null },
}, { timestamps: true });

export default mongoose.models.KelviqEvent || mongoose.model("KelviqEvent", kelviqEventSchema);
