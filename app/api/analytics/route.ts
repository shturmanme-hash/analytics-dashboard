import { NextRequest, NextResponse } from "next/server";
import { fetchDashboardData } from "@/lib/bigquery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = process.env.DASHBOARD_TOKEN;
  if (token) {
    const provided = req.nextUrl.searchParams.get("token");
    if (provided !== token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const sp = req.nextUrl.searchParams;
    const data = await fetchDashboardData({
      date_from: sp.get("date_from") || undefined,
      date_to: sp.get("date_to") || undefined,
      utm_source: sp.get("utm_source") || undefined,
      utm_medium: sp.get("utm_medium") || undefined,
      utm_campaign: sp.get("utm_campaign") || undefined,
      channel: sp.get("channel") || undefined,
      deal_stage: sp.get("deal_stage") || undefined,
      deal_category: sp.get("deal_category") || undefined,
      lead_status: sp.get("lead_status") || undefined,
      assigned: sp.get("assigned") || undefined,
    });

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err: any) {
    console.error("BigQuery error:", err);
    return NextResponse.json(
      { error: "Failed to fetch data", details: err.message },
      { status: 500 }
    );
  }
}
