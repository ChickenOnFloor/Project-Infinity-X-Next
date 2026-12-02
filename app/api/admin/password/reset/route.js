import crypto from "node:crypto";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import AdminUser from "@/models/AdminUser";
import AdminPasswordReset from "@/models/AdminPasswordReset";
import { hashAdminPassword, isAdminAuthConfigured } from "@/lib/adminAuth";
import { consumeIpRateLimit, jsonBody, requireSameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  if (!isAdminAuthConfigured()) {
    return Response.json({ error: "Admin password reset is not configured." }, { status: 503 });
  }
  try {
    if (!(await consumeIpRateLimit(request, { scope: "admin-reset-password", limit: 10, windowMs: 60 * 60_000 }))) {
      return Response.json({ error: "Too many reset attempts. Request a fresh reset link later." }, { status: 429 });
    }
  } catch {
    return Response.json({ error: "Password recovery is temporarily unavailable." }, { status: 503 });
  }

  let token;
  let password;
  try {
    const body = await jsonBody(request, 4_096);
    token = typeof body?.token === "string" ? body.token : "";
    password = typeof body?.password === "string" ? body.password : "";
  } catch {
    return Response.json({ error: "This reset link is invalid or expired. Request a new one." }, { status: 400 });
  }

  if (!/^[A-Za-z\d_-]{40,64}$/.test(token)) {
    return Response.json({ error: "This reset link is invalid or expired. Request a new one." }, { status: 400 });
  }
  if (password.length < 14 || password.length > 128) {
    return Response.json({ error: "Use a password between 14 and 128 characters." }, { status: 400 });
  }

  try {
    await connectDB();
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const now = new Date();
    const validToken = await AdminPasswordReset.exists({ tokenHash, expiresAt: { $gt: now }, consumedAt: null });
    if (!validToken) {
      return Response.json({ error: "This reset link is invalid or expired. Request a new one." }, { status: 400 });
    }
    const passwordHash = await hashAdminPassword(password);
    const session = await mongoose.startSession();
    let resetSucceeded = false;
    try {
      await session.withTransaction(async () => {
        const reset = await AdminPasswordReset.findOneAndUpdate(
          { tokenHash, expiresAt: { $gt: now }, consumedAt: null },
          { $set: { consumedAt: now } },
          { new: true, session }
        ).select("username").lean();
        if (!reset || reset.username !== process.env.ADMIN_USERNAME) return;

        const result = await AdminUser.updateOne(
          { username: reset.username },
          { $set: { passwordHash, resetRequestedAt: null, failedLoginCount: 0, loginLockedUntil: null }, $inc: { sessionVersion: 1 } },
          { session }
        );
        if (!result.matchedCount) throw new Error("configured admin user was not found");
        await AdminPasswordReset.updateMany(
          { username: reset.username, consumedAt: null },
          { $set: { consumedAt: now } },
          { session }
        );
        resetSucceeded = true;
      });
    } finally {
      await session.endSession();
    }
    if (!resetSucceeded) {
      return Response.json({ error: "This reset link is invalid or expired. Request a new one." }, { status: 400 });
    }
    return Response.json({ reset: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[admin] password reset failed:", error?.name || "unknown error");
    return Response.json({ error: "Could not reset the password right now. Request a new link and try again." }, { status: 503 });
  }
}
