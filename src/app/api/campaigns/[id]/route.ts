import { NextRequest, NextResponse } from "next/server";
import { newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { logAgentEvent, mapCampaignRow } from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";
import { setMetaCampaignStatus } from "@/lib/integrations/meta-ads";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const body = (await req.json()) as { action: "pause" | "request_budget_increase"; newDailyBudgetInr?: number };
    const db = await getDb();
    const row = await db.get<Record<string, unknown>>("SELECT * FROM ad_campaigns WHERE id = ?", [id]);
    if (!row) return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    const campaign = mapCampaignRow(row);
    const now = new Date().toISOString();

    if (body.action === "pause") {
      if (campaign.metaCampaignId) {
        await setMetaCampaignStatus({
          metaCampaignId: campaign.metaCampaignId,
          status: "PAUSED",
          explicitHumanApproval: false,
        });
      }
      await db.execute("UPDATE ad_campaigns SET status = 'PAUSED', updated_at = ? WHERE id = ?", [now, id]);
      await logAgentEvent({
        productId: campaign.productId,
        agentName: "MetaAdsAgent",
        level: "info",
        message: `Paused campaign "${campaign.name}".`,
      });
      return NextResponse.json({ ok: true, status: "PAUSED" });
    }

    if (body.action === "request_budget_increase" && body.newDailyBudgetInr) {
      // Budget increases ALWAYS go through the Approval Gate
      await db.execute(
        `INSERT INTO approval_requests (
          id, product_id, entity_type, entity_id, title, description, risk_level, financial_impact_inr, payload_json, status, created_at
        ) VALUES (?, ?, 'ad_campaign', ?, ?, ?, 'high_spend', ?, ?, 'pending', ?)`,
        [
          newId("apr"),
          campaign.productId,
          campaign.id,
          `Budget Increase Request: ${campaign.name}`,
          `Increase daily budget from ₹${campaign.dailyBudgetInr} to ₹${body.newDailyBudgetInr}/day.`,
          body.newDailyBudgetInr,
          JSON.stringify({ previousBudgetInr: campaign.dailyBudgetInr, requestedBudgetInr: body.newDailyBudgetInr }),
          now,
        ]
      );
      return NextResponse.json({ ok: true, queuedForApproval: true });
    }

    return NextResponse.json({ error: "Unsupported campaign action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Campaign update failed" },
      { status: 400 }
    );
  }
}
