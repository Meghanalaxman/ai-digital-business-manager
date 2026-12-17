import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAutonomySettings, logAgentEvent } from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";

export async function PATCH(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = (await req.json()) as Record<string, unknown>;
    const productId = String(body.productId || "");
    const existing = await getAutonomySettings(productId);
    if (!existing) return NextResponse.json({ error: "Autonomy settings not found" }, { status: 404 });

    const db = await getDb();
    const now = new Date().toISOString();
    const boolNum = (val: unknown, fallback: boolean) =>
      typeof val === "boolean" ? (val ? 1 : 0) : fallback ? 1 : 0;

    await db.execute(
      `UPDATE autonomy_settings SET
        max_daily_ad_budget_inr = ?,
        max_monthly_ad_budget_inr = ?,
        max_daily_ig_posts = ?,
        auto_research = ?,
        auto_generate_content = ?,
        auto_generate_creatives = ?,
        auto_prepare_campaigns = ?,
        auto_schedule_approved_posts = ?,
        auto_publish_approved_posts = ?,
        auto_generate_reports = ?,
        auto_apply_low_risk_optimizations = ?,
        require_approval_for_ad_launch = ?,
        require_approval_for_budget_increase = ?,
        require_approval_for_content_publish = ?,
        active_markets_json = ?,
        updated_at = ?
       WHERE product_id = ?`,
      [
        Number(body.maxDailyAdBudgetInr ?? existing.maxDailyAdBudgetInr),
        Number(body.maxMonthlyAdBudgetInr ?? existing.maxMonthlyAdBudgetInr),
        Number(body.maxDailyIgPosts ?? existing.maxDailyIgPosts),
        boolNum(body.autoResearch, existing.autoResearch),
        boolNum(body.autoGenerateContent, existing.autoGenerateContent),
        boolNum(body.autoGenerateCreatives, existing.autoGenerateCreatives),
        boolNum(body.autoPrepareCampaigns, existing.autoPrepareCampaigns),
        boolNum(body.autoScheduleApprovedPosts, existing.autoScheduleApprovedPosts),
        boolNum(body.autoPublishApprovedPosts, existing.autoPublishApprovedPosts),
        boolNum(body.autoGenerateReports, existing.autoGenerateReports),
        boolNum(body.autoApplyLowRiskOptimizations, existing.autoApplyLowRiskOptimizations),
        boolNum(body.requireApprovalForAdLaunch, existing.requireApprovalForAdLaunch),
        boolNum(body.requireApprovalForBudgetIncrease, existing.requireApprovalForBudgetIncrease),
        boolNum(body.requireApprovalForContentPublish, existing.requireApprovalForContentPublish),
        JSON.stringify(Array.isArray(body.activeMarkets) ? body.activeMarkets : existing.activeMarkets),
        now,
        productId,
      ]
    );

    await logAgentEvent({
      productId,
      agentName: "AutonomyPolicy",
      level: "info",
      message: "Updated autonomy & spend guardrail settings.",
    });

    const updated = await getAutonomySettings(productId);
    return NextResponse.json({ autonomySettings: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update settings" },
      { status: 400 }
    );
  }
}
