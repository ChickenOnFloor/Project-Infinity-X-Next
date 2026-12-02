import mongoose from "mongoose";

const adminUserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  sessionVersion: { type: Number, default: 0 },
  resetRequestedAt: { type: Date, default: null },
  failedLoginCount: { type: Number, default: 0 },
  loginLockedUntil: { type: Date, default: null },
}, { timestamps: true });

export default mongoose.models.AdminUser || mongoose.model("AdminUser", adminUserSchema);
