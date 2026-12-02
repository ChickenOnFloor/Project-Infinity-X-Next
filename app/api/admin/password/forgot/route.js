import crypto from "node:crypto";
import { connectDB } from "@/lib/db";
import AdminUser from "@/models/AdminUser";
import AdminPasswordReset from "@/models/AdminPasswordReset";
import { ensureAdminUser, isAdminAuthConfigured } from "@/lib/adminAuth";
import { sendAdminPasswordResetEmail } from "@/lib/email";
import { consumeIpRateLimit, jsonBody, requireSameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GENERIC_RESPONSE = { message: "If that address matches the admin recovery email, a reset link will arrive shortly." };

function recoveryConfigured() {
  const hasSender = Boolean(process.env.FROM_EMAIL && (process.env.RESEND_API_KEY || process.env.EMAIL_PROVIDER === "nodemailer"));
  const hasBaseUrl = Boolean(process.env.APP_URL || process.env.SITE_URL || process.env.VERCEL_URL || process.env.NODE_ENV !== "production");
  return isAdminAuthConfigured() && Boolean(process.env.ADMIN_ALERT_EMAIL) && hasSender && hasBaseUrl;
}

function timingSafeEmailMatch(candidate, configured) {
  const left = crypto.createHash("sha256").update(String(candidate).trim().toLowerCase()).digest();
  const right = crypto.createHash("sha256").update(String(configured).trim().toLowerCase()).digest();
  return crypto.timingSafeEqual(left, right);
}

function getAppUrl() {
  const base = process.env.APP_URL || process.env.SITE_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  return new URL(base);
}

export async function POST(request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  if (!recoveryConfigured()) {
    return Response.json({ error: "Password recovery needs ADMIN_ALERT_EMAIL, FROM_EMAIL, a mail provider, and an app URL configured on the server." }, { status: 503 });
  }
  try {
    if (!(await consumeIpRateLimit(request, { scope: "admin-forgot-password", limit: 8, windowMs: 60 * 60_000 }))) {
      return Response.json(GENERIC_RESPONSE, { status: 202, headers: { "Cache-Control": "no-store" } });
    }
  } catch {
    return Response.json({ error: "Password recovery is temporarily unavailable." }, { status: 503 });
  }

  let email;
  try {
    const body = await jsonBody(request, 4_096);
    email = typeof body?.email === "string" ? body.email.trim() : "";
  } catch (error) {
    return Response.json({ error: "Enter your recovery email." }, { status: 400 });
  }

  if (!email || email.length > 320 || !timingSafeEmailMatch(email, process.env.ADMIN_ALERT_EMAIL)) {
    return Response.json(GENERIC_RESPONSE, { status: 202, headers: { "Cache-Control": "no-store" } });
  }

  try {
    await connectDB();
    const admin = await ensureAdminUser();
    const now = new Date();
    const cooldown = new Date(now.getTime() - 60_000);
    const rateLimitedAdmin = await AdminUser.findOneAndUpdate(
      {
        username: admin.username,
        $or: [{ resetRequestedAt: null }, { resetRequestedAt: { $lte: cooldown } }],
      },
      { $set: { resetRequestedAt: now } },
      { new: true }
    ).select("username").lean();

    if (!rateLimitedAdmin) {
      return Response.json(GENERIC_RESPONSE, { status: 202, headers: { "Cache-Control": "no-store" } });
    }

    await AdminPasswordReset.updateMany(
      { username: admin.username, consumedAt: null },
      { $set: { consumedAt: now } }
    );

    const rawToken = crypto.randomBytes(32).toString("base64url");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    await AdminPasswordReset.create({
      username: admin.username,
      tokenHash,
      expiresAt: new Date(now.getTime() + 30 * 60_000),
    });

    const resetUrl = getAppUrl();
    resetUrl.pathname = "/admin/reset";
    resetUrl.search = "";
    resetUrl.hash = new URLSearchParams({ token: rawToken }).toString();
    await sendAdminPasswordResetEmail({ toEmail: process.env.ADMIN_ALERT_EMAIL, resetUrl: resetUrl.toString() });
  } catch (error) {
    console.error("[admin] password reset email failed:", error?.name || "unknown error");
  }

  return Response.json(GENERIC_RESPONSE, { status: 202, headers: { "Cache-Control": "no-store" } });
}
