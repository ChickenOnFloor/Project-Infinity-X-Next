import { connectDB } from "@/lib/db";
import Key from "@/models/Key";
import { checkAdminAuth } from "@/lib/adminAuth";
import { PLAN_CATALOG } from "@/lib/plans";

export async function GET(request) {
  const authError = await checkAdminAuth(request);
  if (authError) return authError;

  try {
    await connectDB();

    const result = {};
    for (const [publicPlan, config] of Object.entries(PLAN_CATALOG)) {
      const unused = await Key.countDocuments({ plan: config.storagePlan, status: "unused" });
      const used = await Key.countDocuments({ plan: config.storagePlan, status: "used" });
      result[publicPlan] = { unused, used };
    }

    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[admin] stock lookup failed:", err?.name || "unknown error");
    return Response.json({ error: "failed to load stock" }, { status: 500 });
  }
}
