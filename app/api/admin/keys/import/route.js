import { connectDB } from "@/lib/db";
import Key from "@/models/Key";
import { checkAdminAuth } from "@/lib/adminAuth";
import { PLAN_CATALOG, PUBLIC_PLAN_IDS } from "@/lib/plans";
import { jsonBody, requireSameOrigin } from "@/lib/security";

function isCodeDuplicateError(err) {
  return err?.code === 11000 && err?.keyPattern?.code === 1;
}

export async function POST(request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const authError = await checkAdminAuth(request);
  if (authError) return authError;

  try {
    await connectDB();

    const body = await jsonBody(request, 256 * 1024);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json({ error: "Send a plan and a list of keys." }, { status: 400 });
    }
    const { plan, keys } = body;

    const planConfig = Object.hasOwn(PLAN_CATALOG, plan) ? PLAN_CATALOG[plan] : null;
    if (!planConfig) {
      return Response.json(
        { error: `plan must be one of: ${PUBLIC_PLAN_IDS.join(", ")}` },
        { status: 400 }
      );
    }
    if (!Array.isArray(keys) || keys.length === 0 || keys.length > 500) {
      return Response.json(
        { error: "keys must contain between 1 and 500 entries" },
        { status: 400 }
      );
    }

    if (keys.some((key) => typeof key !== "string" || key.length > 256)) {
      return Response.json({ error: "Each key must be a string no longer than 256 characters." }, { status: 400 });
    }

    const cleaned = keys.map((k) => String(k).trim()).filter(Boolean);
    const uniqueCodes = [...new Set(cleaned)];
    const duplicateSubmitted = cleaned.length - uniqueCodes.length;

    const existingKeys = await Key.find({ code: { $in: uniqueCodes } }).select("code").lean();
    const duplicateDbCodes = existingKeys.map((doc) => doc.code);

    const codesToInsert = uniqueCodes.filter((code) => !duplicateDbCodes.includes(code));
    let inserted = 0;
    let skipped = duplicateSubmitted + duplicateDbCodes.length;
    let errors = 0;

    for (const code of codesToInsert) {
      try {
        await Key.create({ code, plan: planConfig.storagePlan, status: "unused" });
        inserted++;
      } catch (err) {
        if (isCodeDuplicateError(err)) {
          skipped++;
          duplicateDbCodes.push(code);
        } else {
          errors++;
        }
      }
    }

    const remaining = await Key.countDocuments({ plan: planConfig.storagePlan, status: "unused" });

    return Response.json({
      plan,
      submitted: cleaned.length,
      inserted,
      skipped,
      errors,
      remaining,
    });
  } catch (err) {
    console.error("[admin] import failed:", err?.name || "unknown error");
    return Response.json({ error: err.status === 413 ? err.message : "import failed" }, { status: err.status || 500 });
  }
}
