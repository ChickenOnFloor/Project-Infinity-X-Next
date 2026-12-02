import crypto from "node:crypto";
import { sendKeyEmail } from "@/lib/email";
import { PLAN_CATALOG } from "@/lib/plans";
import { connectDB } from "@/lib/db";
import { encryptFlowAuthKey } from "@/lib/flowAuthVault";
import KelviqEvent from "@/models/KelviqEvent";
import { boundedText } from "@/lib/security";

export const runtime = "nodejs";

function getPlanMap() {
  return new Map(
    Object.entries(PLAN_CATALOG)
      .map(([publicPlan, config]) => [process.env[config.envKey], { publicPlan, ...config }])
      .filter(([identifier]) => identifier)
  );
}

async function issueFlowAuthKey({ plan, checkoutSessionId }) {
  const projectId = process.env.FLOWAUTH_PROJECT_ID;
  const apiToken = process.env.FLOWAUTH_API_TOKEN;
  if (!projectId || !apiToken) throw new Error("FlowAuth is not configured");

  const keyRequest = {
    count: 1,
    length: 32,
    tier: "premium",
    note: `Kelviq order ${checkoutSessionId} (${plan.label})`,
  };
  if (plan.flowAuthDurationDays) keyRequest.duration_days = plan.flowAuthDurationDays;

  const response = await fetch(`https://flowauth.net/v1/projects/${encodeURIComponent(projectId)}/keys`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": `kelviq-order:${checkoutSessionId}`,
    },
    body: JSON.stringify(keyRequest),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    console.error(`[flowauth] key creation failed with HTTP ${response.status}`);
    throw new Error("FlowAuth key creation failed");
  }

  const result = await response.json();
  const key = result?.created?.[0]?.key_value;
  if (!key) throw new Error("FlowAuth returned no key");
  return key;
}

function verifyWebhook(rawBody, headers, secret) {
  const webhookId = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatureHeader = headers.get("webhook-signature");
  const timestampSeconds = Number(timestamp);

  if (!webhookId || !timestamp || !signatureHeader || !Number.isFinite(timestampSeconds)) {
    return null;
  }
  if (Math.abs(Date.now() / 1000 - timestampSeconds) > 300) return null;

  const signatureParts = signatureHeader.split(",");
  if (signatureParts.length !== 2 || signatureParts[0] !== "v1" || !/^[a-f\d]{64}$/i.test(signatureParts[1])) {
    return null;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${webhookId}.${timestamp}.${rawBody}`, "utf8")
    .digest();
  const received = Buffer.from(signatureParts[1], "hex");
  if (received.length !== expected.length || !crypto.timingSafeEqual(expected, received)) return null;

  try {
    return JSON.parse(rawBody);
  } catch {
    return null;
  }
}

export async function POST(request) {
  let rawBody;
  try {
    rawBody = await boundedText(request, 256 * 1024);
  } catch (error) {
    return new Response(error.status === 413 ? "payload too large" : "invalid payload", { status: error.status || 400 });
  }
  const webhookId = request.headers.get("webhook-id");
  const timestamp = request.headers.get("webhook-timestamp");
  const signatureHeader = request.headers.get("webhook-signature");

  // Kelviq's dashboard sends an empty, unsigned POST to check reachability.
  // Its docs classify a deliberate 4xx as reachable and a 5xx as unavailable.
  if (!rawBody && !webhookId && !timestamp && !signatureHeader) {
    return new Response("unsigned endpoint verification probe", { status: 400 });
  }

  const secret = process.env.KELVIQ_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[kelviq webhook] KELVIQ_WEBHOOK_SECRET is not configured");
    return new Response("webhook is not configured", { status: 503 });
  }

  const event = verifyWebhook(rawBody, request.headers, secret);
  if (!event) return new Response("invalid webhook signature", { status: 400 });

  // Kelviq's signed test events must exercise verification without issuing a
  // real key or consuming inventory.
  if (event.test === true) return Response.json({ received: true, test: true });

  if (event.type !== "checkout.completed") {
    return Response.json({ received: true });
  }

  const checkout = event.data?.object;
  if (checkout?.status !== "success") return Response.json({ received: true });

  const planIdentifier = checkout.plan?.identifier;
  const plan = getPlanMap().get(planIdentifier);
  const buyerEmail = checkout.customer?.email || checkout.email;
  const eventId = event.id || request.headers.get("webhook-id");
  const checkoutSessionId = checkout.id;

  if (!plan || typeof buyerEmail !== "string" || buyerEmail.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail) || typeof eventId !== "string" || eventId.length > 200 || typeof checkoutSessionId !== "string" || checkoutSessionId.length > 200) {
    console.error("[kelviq webhook] checkout event is missing plan, buyer email, event ID, or session ID");
    return new Response("checkout event missing required data", { status: 400 });
  }

  const now = new Date();
  const purchasedAt = Number.isFinite(Date.parse(event.created_at)) ? new Date(event.created_at) : now;
  const lockExpiresAt = new Date(now.getTime() + 2 * 60_000);
  const filter = {
    checkoutSessionId,
    $or: [{ status: { $ne: "processing" } }, { lockExpiresAt: { $lte: now } }],
  };
  const updates = {
    $set: {
      eventId,
      plan: plan.publicPlan,
      status: "processing",
      lockExpiresAt,
      buyerEmail: buyerEmail.toLowerCase(),
      amount: typeof checkout.amount === "string" || typeof checkout.amount === "number" ? String(checkout.amount).slice(0, 32) : null,
      currency: typeof checkout.currency === "string" ? checkout.currency.slice(0, 12).toUpperCase() : null,
      purchasedAt,
    },
  };
  let claim;
  try {
    await connectDB();
    try {
      claim = await KelviqEvent.findOneAndUpdate(filter, updates, { new: true, upsert: true });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      claim = await KelviqEvent.findOneAndUpdate(filter, updates, { new: true });
    }
    if (!claim) {
      const prior = await KelviqEvent.findOne({ checkoutSessionId }).select("status").lean();
      if (prior?.status === "delivered") return Response.json({ received: true, duplicate: true });
      return new Response("event is already processing", { status: 503 });
    }

    const keyCode = await issueFlowAuthKey({ plan, checkoutSessionId });
    await KelviqEvent.updateOne(
      { checkoutSessionId, eventId, status: "processing" },
      { $set: { flowAuthKeyEncrypted: encryptFlowAuthKey(keyCode), keyIssuedAt: new Date() } }
    );
    await sendKeyEmail({
      toEmail: buyerEmail,
      plan: plan.publicPlan,
      keyCode,
      receipt: {
        orderId: checkout.id,
        amount: checkout.amount,
        currency: checkout.currency,
        purchasedAt: event.created_at,
        status: checkout.status,
      },
    });
    await KelviqEvent.updateOne(
      { checkoutSessionId, eventId, status: "processing" },
      { $set: { status: "delivered", deliveredAt: new Date(), emailDeliveredAt: new Date(), lockExpiresAt: new Date(0) } }
    );
    console.log(`[kelviq webhook] delivered ${plan.label} order`);
    return Response.json({ received: true });
  } catch (error) {
    await KelviqEvent.updateOne(
      { checkoutSessionId, eventId, status: "processing" },
      { $set: { status: "failed", lockExpiresAt: new Date(0) } }
    ).catch(() => {});
    console.error("[kelviq webhook] processing failed:", error?.name || "unknown error");
    // Kelviq retries non-2xx responses. FlowAuth's idempotency key ensures a
    // retry for this checkout reuses the same generated key.
    return new Response("webhook processing failed", { status: 500 });
  }
}
