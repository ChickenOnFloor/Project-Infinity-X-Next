import mongoose from "mongoose";

const kelviqEventSchema = new mongoose.Schema({
  checkoutSessionId: { type: String, required: true, unique: true },
  eventId: { type: String, required: true, index: true },
  plan: { type: String, required: true },
  status: { type: String, enum: ["processing", "failed", "delivered"], required: true, index: true },
  lockExpiresAt: { type: Date, required: true },
  deliveredAt: { type: Date, default: null },
}, { timestamps: true });

export default mongoose.models.KelviqEvent || mongoose.model("KelviqEvent", kelviqEventSchema);
