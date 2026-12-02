import {
  adminSessionCookie,
  createAdminSession,
  authenticateAdmin,
  ensureAdminUser,
  hasAdminSession,
  isAdminAuthConfigured,
} from "@/lib/adminAuth";
import { consumeIpRateLimit, jsonBody, requireSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(request) {
  return Response.json(
    { configured: isAdminAuthConfigured(), authenticated: await hasAdminSession(request) },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  if (!isAdminAuthConfigured()) {
    return Response.json({ error: "Set ADMIN_USERNAME, ADMIN_PASSWORD, and ADMIN_SESSION_SECRET to enable admin login." }, { status: 503 });
  }

  try {
    if (!(await consumeIpRateLimit(request, { scope: "admin-login", limit: 20, windowMs: 15 * 60_000 }))) {
      return Response.json({ error: "Too many sign-in attempts. Try again in 15 minutes." }, { status: 429 });
    }
  } catch {
    return Response.json({ error: "Sign-in is temporarily unavailable." }, { status: 503 });
  }

  let credentials;
  try {
    credentials = await jsonBody(request, 4_096);
  } catch (error) {
    return Response.json({ error: error.status === 413 ? error.message : "Enter your username and password." }, { status: error.status || 400 });
  }

  try {
    await ensureAdminUser();
    const isValid = await authenticateAdmin(credentials?.username, credentials?.password);
    if (!isValid) return Response.json({ error: "That username or password is incorrect." }, { status: 401 });

    const admin = await ensureAdminUser();
    const token = createAdminSession(admin.username, admin.sessionVersion);
    return Response.json(
      { authenticated: true },
      { headers: { "Cache-Control": "no-store", "Set-Cookie": adminSessionCookie(token) } }
    );
  } catch (error) {
    console.error("[admin] sign-in failed:", error?.name || "unknown error");
    return Response.json({ error: "Could not sign in right now. Try again shortly." }, { status: 503 });
  }
}

export async function DELETE(request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  return new Response(null, {
    status: 204,
    headers: {
      "Cache-Control": "no-store",
      "Set-Cookie": adminSessionCookie("", 0),
    },
  });
}
