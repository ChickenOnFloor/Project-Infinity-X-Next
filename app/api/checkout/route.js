import { PLAN_CATALOG } from "@/lib/plans";
import { consumeIpRateLimit, jsonBody, requireSameOrigin } from "@/lib/security";

function getApiBaseUrl() {
  if (process.env.KELVIQ_ENV === "sandbox") {
    return "https://sandboxapi.kelviq.com/api/v1";
  }
  return "https://api.kelviq.com/api/v1";
}

export async function POST(request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const apiKey = process.env.KELVIQ_SERVER_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "Checkout is not configured yet." }, { status: 503 });
  }
  try {
    if (!(await consumeIpRateLimit(request, { scope: "checkout", limit: 30, windowMs: 10 * 60_000 }))) {
      return Response.json({ error: "Too many checkout requests. Please wait a few minutes." }, { status: 429 });
    }
  } catch {
    return Response.json({ error: "Checkout is temporarily unavailable." }, { status: 503 });
  }

  let body;
  try {
    body = await jsonBody(request, 8_192);
  } catch (error) {
    return Response.json({ error: error.status === 413 ? error.message : "Invalid checkout request." }, { status: error.status || 400 });
  }

  const config = Object.hasOwn(PLAN_CATALOG, body?.plan) ? PLAN_CATALOG[body.plan] : null;
  if (!config) {
    return Response.json({ error: "Choose a valid plan." }, { status: 400 });
  }

  const planIdentifier = process.env[config.envKey];
  if (!planIdentifier) {
    console.error(`[checkout] Missing ${config.envKey}`);
    return Response.json({ error: "This plan is not available for checkout yet." }, { status: 503 });
  }

  const siteUrl = (process.env.SITE_URL || new URL(request.url).origin).replace(/\/$/, "");

  try {
    const upstream = await fetch(`${getApiBaseUrl()}/checkout/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        planIdentifier,
        chargePeriod: config.chargePeriod,
        successUrl: `${siteUrl}/?checkout=success`,
        cancelUrl: `${siteUrl}/?checkout=cancelled`,
        metadata: { source: "project_infinity_x", keyPlan: body.plan },
      }),
      cache: "no-store",
    });

    const result = await upstream.json().catch(() => ({}));
    let checkoutUrl;
    try { checkoutUrl = new URL(result.checkoutUrl); } catch {}
    if (!upstream.ok || !checkoutUrl || checkoutUrl.protocol !== "https:" || !["kelviq.com", "www.kelviq.com"].includes(checkoutUrl.hostname)) {
      console.error("[checkout] Kelviq rejected session creation:", upstream.status);
      return Response.json({ error: "Kelviq could not start checkout. Please try again." }, { status: 502 });
    }

    return Response.json({ checkoutUrl: checkoutUrl.toString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[checkout] Kelviq request failed:", error?.name || "unknown error");
    return Response.json({ error: "Checkout is temporarily unavailable. Please try again." }, { status: 502 });
  }
}
