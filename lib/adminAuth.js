import crypto from "node:crypto";
import { promisify } from "node:util";
import { connectDB } from "@/lib/db";
import AdminUser from "@/models/AdminUser";

const scrypt = promisify(crypto.scrypt);
export const ADMIN_SESSION_COOKIE = "ix_admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 8;

export function isAdminAuthConfigured() {
  return Boolean(
    process.env.ADMIN_USERNAME
    && process.env.ADMIN_PASSWORD?.length >= 14
    && Buffer.byteLength(process.env.ADMIN_SESSION_SECRET || "", "utf8") >= 32
  );
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function sign(payload) {
  return crypto.createHmac("sha256", process.env.ADMIN_SESSION_SECRET).update(payload).digest("base64url");
}

export async function hashAdminPassword(password) {
  const salt = crypto.randomBytes(16);
  const workFactor = 32_768;
  const derived = await scrypt(password, salt, 64, { N: workFactor, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${workFactor}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

async function verifyPasswordHash(password, encoded) {
  const parts = String(encoded || "").split("$");
  const [algorithm, parameter, saltHex, hashHex] = parts.length === 4
    ? parts
    : [parts[0], "16384", parts[1], parts[2]];
  const workFactor = Number(parameter);
  if (algorithm !== "scrypt" || ![16_384, 32_768].includes(workFactor) || !/^[a-f\d]{32}$/i.test(saltHex || "") || !/^[a-f\d]{128}$/i.test(hashHex || "")) {
    return false;
  }
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), 64, {
    N: workFactor,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return safeEqual(actual, Buffer.from(hashHex, "hex"));
}

export async function authenticateAdmin(username, password) {
  if (!isAdminAuthConfigured() || typeof username !== "string" || typeof password !== "string") return false;
  if (username.length > 320 || password.length > 256) return false;
  const identifier = username.trim();
  const usernameMatches = safeEqual(identifier, process.env.ADMIN_USERNAME);
  const recoveryEmailMatches = process.env.ADMIN_ALERT_EMAIL
    ? safeEqual(identifier.toLowerCase(), process.env.ADMIN_ALERT_EMAIL.trim().toLowerCase())
    : false;
  if (!usernameMatches && !recoveryEmailMatches) return false;

  await connectDB();
  const user = await AdminUser.findOne({ username: process.env.ADMIN_USERNAME }).select("+passwordHash").lean();
  if (!user) return safeEqual(password, process.env.ADMIN_PASSWORD);
  if (user.loginLockedUntil && new Date(user.loginLockedUntil).getTime() > Date.now()) return false;

  const valid = await verifyPasswordHash(password, user.passwordHash);
  if (valid) {
    if (String(user.passwordHash).split("$").length === 3) {
      const upgradedHash = await hashAdminPassword(password);
      await AdminUser.updateOne({ username: user.username }, { $set: { passwordHash: upgradedHash } });
    }
    await AdminUser.updateOne(
      { username: user.username },
      { $set: { failedLoginCount: 0, loginLockedUntil: null } }
    );
    return true;
  }

  const now = new Date();
  const lockedUntil = new Date(now.getTime() + 15 * 60_000);
  const expiredLock = {
    $and: [
      { $ne: [{ $ifNull: ["$loginLockedUntil", null] }, null] },
      { $lte: ["$loginLockedUntil", now] },
    ],
  };
  const nextFailureCount = {
    $cond: [expiredLock, 1, { $add: [{ $ifNull: ["$failedLoginCount", 0] }, 1] }],
  };
  await AdminUser.findOneAndUpdate(
    { username: user.username },
    [{ $set: {
      failedLoginCount: nextFailureCount,
      loginLockedUntil: {
        $cond: [
          { $and: [{ $not: [expiredLock] }, { $gte: [nextFailureCount, 10] }] },
          lockedUntil,
          { $ifNull: ["$loginLockedUntil", null] },
        ],
      },
    } }]
  );
  return false;
}

export async function ensureAdminUser() {
  await connectDB();
  let user = await AdminUser.findOne({ username: process.env.ADMIN_USERNAME });
  if (user) return user;

  const passwordHash = await hashAdminPassword(process.env.ADMIN_PASSWORD);
  try {
    user = await AdminUser.create({ username: process.env.ADMIN_USERNAME, passwordHash, sessionVersion: 0 });
    return user;
  } catch (error) {
    if (error?.code !== 11000) throw error;
    return AdminUser.findOne({ username: process.env.ADMIN_USERNAME });
  }
}

export function createAdminSession(username, sessionVersion = 0) {
  const payload = Buffer.from(JSON.stringify({
    sub: username,
    ver: sessionVersion,
    exp: Math.floor(Date.now() / 1000) + ADMIN_SESSION_TTL_SECONDS,
  })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export async function hasAdminSession(request) {
  if (!isAdminAuthConfigured()) return false;
  const cookieHeader = request.headers.get("cookie") || "";
  const cookie = cookieHeader.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${ADMIN_SESSION_COOKIE}=`));
  if (!cookie) return false;

  const token = cookie.slice(ADMIN_SESSION_COOKIE.length + 1);
  if (token.length > 1024) return false;
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return false;
  const payload = token.slice(0, separator);
  if (!safeEqual(token.slice(separator + 1), sign(payload))) return false;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (session.sub !== process.env.ADMIN_USERNAME || !Number.isSafeInteger(session.exp) || !Number.isSafeInteger(session.ver) || Number(session.exp) <= Date.now() / 1000) return false;
    await connectDB();
    const user = await AdminUser.findOne({ username: process.env.ADMIN_USERNAME }).select("sessionVersion").lean();
    return Boolean(user) && Number(session.ver) === Number(user.sessionVersion || 0);
  } catch {
    return false;
  }
}

export function adminSessionCookie(token, maxAge = ADMIN_SESSION_TTL_SECONDS) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ADMIN_SESSION_COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=${maxAge}${secure}`;
}

export async function checkAdminAuth(request) {
  if (!isAdminAuthConfigured()) {
    console.error("[admin] ADMIN_USERNAME, ADMIN_PASSWORD, and ADMIN_SESSION_SECRET must be configured");
    return Response.json({ error: "admin login is not configured" }, { status: 503 });
  }
  if (!(await hasAdminSession(request))) {
    return Response.json({ error: "please sign in again" }, { status: 401 });
  }
  return null;
}
