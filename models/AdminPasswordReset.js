import mongoose from "mongoose";

const adminPasswordResetSchema = new mongoose.Schema({
  username: { type: String, required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  consumedAt: { type: Date, default: null, index: true },
}, { timestamps: true });

export default mongoose.models.AdminPasswordReset || mongoose.model("AdminPasswordReset", adminPasswordResetSchema);
