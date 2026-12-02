import crypto from "node:crypto";
import { connectDB } from "@/lib/db";
import AdminRateLimit from "@/models/AdminRateLimit";

export async function boundedText(request, maxBytes) {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw Object.assign(new Error("Request body is too large."), { status: 413 });
  }
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let byteLength = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    byteLength += value.byteLength;
    if (byteLength > maxBytes) {
      await reader.cancel();
      throw Object.assign(new Error("Request body is too large."), { status: 413 });
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)), byteLength).toString("utf8");
}

export async function jsonBody(request, maxBytes = 16_384) {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw Object.assign(new Error("Send a JSON request."), { status: 415 });
  }
  const raw = await boundedText(request, maxBytes);
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error("Invalid JSON request."), { status: 400 });
  }
}

export function requireSameOrigin(request) {
  const originHeader = request.headers.get("origin");
  if (!originHeader || request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  let origin;
  try { origin = new URL(originHeader).origin; } catch {
    return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const allowedOrigins = new Set();
  try { allowedOrigins.add(new URL(request.url).origin); } catch {}
  for (const configured of [process.env.APP_URL, process.env.SITE_URL]) {
    if (!configured) continue;
    try { allowedOrigins.add(new URL(configured).origin); } catch {}
  }
  if (process.env.VERCEL_URL) allowedOrigins.add(`https://${process.env.VERCEL_URL}`);
  return allowedOrigins.has(origin)
    ? null
    : Response.json({ error: "Request origin is not allowed." }, { status: 403 });
}
export async function consumeIpRateLimit(request, { scope, limit, windowMs }) {
  await connectDB();
  const vercelRequest = Boolean(request.headers.get("x-vercel-id"));
  const rawIp = vercelRequest ? request.headers.get("x-vercel-forwarded-for") : null;
  const ip = rawIp?.split(",")[0].trim().slice(0, 128) || "unknown";
  const keyMaterial = process.env.ADMIN_SESSION_SECRET || process.env.KELVIQ_WEBHOOK_SECRET || "infinity-x-rate-limit";
  const key = crypto.createHmac("sha256", keyMaterial).update(`${scope}:${ip}`).digest("hex");
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  const expired = { $lte: [{ $ifNull: ["$resetAt", new Date(0)] }, now] };
  const pipeline = [{ $set: {
    count: { $cond: [expired, 1, { $add: [{ $ifNull: ["$count", 0] }, 1] }] },
    resetAt: { $cond: [expired, resetAt, "$resetAt"] },
  } }];
  let counter;
  try {
    counter = await AdminRateLimit.findOneAndUpdate({ _id: key }, pipeline, { upsert: true, new: true }).lean();
  } catch (error) {
    if (error?.code !== 11000) throw error;
    counter = await AdminRateLimit.findOneAndUpdate({ _id: key }, pipeline, { new: true }).lean();
  }
  return counter.count <= limit;
}
