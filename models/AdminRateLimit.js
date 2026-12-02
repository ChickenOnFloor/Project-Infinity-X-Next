import mongoose from "mongoose";

const adminRateLimitSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  count: { type: Number, required: true, default: 0 },
  resetAt: { type: Date, required: true, index: { expires: 0 } },
}, { versionKey: false });

export default mongoose.models.AdminRateLimit || mongoose.model("AdminRateLimit", adminRateLimitSchema);
