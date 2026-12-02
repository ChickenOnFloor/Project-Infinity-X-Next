import { checkAdminAuth } from "@/lib/adminAuth";
import { connectDB } from "@/lib/db";
import KelviqEvent from "@/models/KelviqEvent";

export const runtime = "nodejs";

export async function GET(request) {
  const authError = await checkAdminAuth(request);
  if (authError) return authError;

  try {
    await connectDB();
    const records = await KelviqEvent.find({})
      .sort({ purchasedAt: -1, createdAt: -1 })
      .limit(100)
      .select("checkoutSessionId plan status buyerEmail amount currency purchasedAt createdAt deliveredAt emailDeliveredAt")
      .lean();

    const revenue = await KelviqEvent.aggregate([
      { $match: { currency: { $type: "string" }, amount: { $ne: null } } },
      { $group: {
        _id: "$currency",
        amount: { $sum: { $convert: { input: "$amount", to: "double", onError: 0, onNull: 0 } } },
      } },
      { $project: { _id: 0, currency: "$_id", amount: 1 } },
    ]);
    const sales = records.map((record) => ({
      id: record.checkoutSessionId,
      plan: record.plan,
      status: record.status,
      email: record.buyerEmail,
      amount: record.amount,
      currency: typeof record.currency === "string" ? record.currency : "",
      purchasedAt: record.purchasedAt || record.createdAt,
      deliveredAt: record.emailDeliveredAt || record.deliveredAt,
    }));

    return Response.json({
      sales,
      totalSales: await KelviqEvent.countDocuments({}),
      deliveredSales: await KelviqEvent.countDocuments({ status: "delivered" }),
      revenue,
    }, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) {
    console.error("[admin] sales lookup failed:", error?.name || "unknown error");
    return Response.json({ error: "failed to load sales" }, { status: 500 });
  }
}
