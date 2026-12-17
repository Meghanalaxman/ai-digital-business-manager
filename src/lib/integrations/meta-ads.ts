import { getConnection } from "./credentials";
import type { AdCampaign, AutonomySettings } from "@/lib/types";

const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v22.0";

export async function getMetaAdsCredentials(): Promise<{
  accessToken: string;
  adAccountId: string;
} | null> {
  const conn = await getConnection("meta_ads");
  const accessToken = conn?.credentials.accessToken || process.env.META_ACCESS_TOKEN;
  const rawId = conn?.credentials.adAccountId || conn?.accountId || process.env.META_AD_ACCOUNT_ID;
  if (!accessToken || !rawId) return null;
  const adAccountId = rawId.startsWith("act_") ? rawId : `act_${rawId}`;
  return { accessToken, adAccountId };
}

/**
 * Enforces configured spend caps BEFORE any campaign launch or budget change is permitted.
 */
export function assertWithinBudgetCap(params: {
  requestedDailyBudgetInr: number;
  existingActiveDailyBudgetInr: number;
  currentMonthSpendInr: number;
  settings: AutonomySettings;
}): void {
  if (params.requestedDailyBudgetInr <= 0) {
    throw new Error("Daily budget must be greater than ₹0.");
  }
  const projectedDailyTotal = params.existingActiveDailyBudgetInr + params.requestedDailyBudgetInr;
  if (projectedDailyTotal > params.settings.maxDailyAdBudgetInr) {
    throw new Error(
      `Budget guardrail blocked action: projected daily spend ₹${projectedDailyTotal.toFixed(0)} exceeds max daily cap ₹${params.settings.maxDailyAdBudgetInr.toFixed(0)}.`
    );
  }
  if (params.currentMonthSpendInr + params.requestedDailyBudgetInr > params.settings.maxMonthlyAdBudgetInr) {
    throw new Error(
      `Budget guardrail blocked action: projected spend exceeds monthly cap ₹${params.settings.maxMonthlyAdBudgetInr.toFixed(0)}.`
    );
  }
}

/**
 * Creates a PAUSED campaign in Meta Marketing API (never ACTIVE automatically).
 */
export async function createPausedMetaCampaign(campaign: AdCampaign): Promise<{
  metaCampaignId: string;
}> {
  const creds = await getMetaAdsCredentials();
  if (!creds) {
    throw new Error("Meta Ads account is not connected via official OAuth.");
  }

  const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${creds.adAccountId}/campaigns`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: campaign.name,
      objective: campaign.objective || "OUTCOME_TRAFFIC",
      status: "PAUSED",
      special_ad_categories: [],
      access_token: creds.accessToken,
    }),
  });
  const json = (await res.json()) as { id?: string; error?: { message: string } };
  if (!res.ok || !json.id) {
    throw new Error(json.error?.message || "Failed to create Meta campaign.");
  }
  return { metaCampaignId: json.id };
}

/**
 * Activates or pauses an approved Meta campaign via official Marketing API.
 */
export async function setMetaCampaignStatus(params: {
  metaCampaignId: string;
  status: "ACTIVE" | "PAUSED";
  explicitHumanApproval: boolean;
}): Promise<void> {
  if (params.status === "ACTIVE" && !params.explicitHumanApproval) {
    throw new Error("Safety violation: Activating a Meta Ads campaign requires explicit human approval.");
  }
  const creds = await getMetaAdsCredentials();
  if (!creds) {
    throw new Error("Meta Ads account is not connected.");
  }

  const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${params.metaCampaignId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      status: params.status,
      access_token: creds.accessToken,
    }),
  });
  const json = (await res.json()) as { success?: boolean; error?: { message: string } };
  if (!res.ok || !json.success) {
    throw new Error(json.error?.message || `Failed to update Meta campaign status to ${params.status}.`);
  }
}

export async function fetchMetaCampaignInsights(metaCampaignId: string): Promise<AdCampaign["insights"] | null> {
  const creds = await getMetaAdsCredentials();
  if (!creds) return null;

  const fields = "impressions,reach,clicks,ctr,cpc,cpm,spend,frequency,actions";
  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${metaCampaignId}/insights?fields=${fields}&date_preset=last_30d&access_token=${encodeURIComponent(creds.accessToken)}`
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    data?: Array<{
      impressions?: string;
      reach?: string;
      clicks?: string;
      ctr?: string;
      cpc?: string;
      cpm?: string;
      spend?: string;
      frequency?: string;
      actions?: Array<{ action_type: string; value: string }>;
    }>;
  };
  const row = json.data?.[0];
  if (!row) return null;

  const linkClicks = Number(row.actions?.find((a) => a.action_type === "link_click")?.value ?? 0);
  const conversions = Number(row.actions?.find((a) => a.action_type === "offsite_conversion")?.value ?? 0);

  return {
    impressions: Number(row.impressions ?? 0),
    reach: Number(row.reach ?? 0),
    clicks: Number(row.clicks ?? 0),
    linkClicks,
    ctr: Number(row.ctr ?? 0),
    cpcInr: Number(row.cpc ?? 0),
    cpmInr: Number(row.cpm ?? 0),
    spendInr: Number(row.spend ?? 0),
    frequency: Number(row.frequency ?? 0),
    conversionsReported: conversions,
    source: "meta_live",
    lastSyncedAt: new Date().toISOString(),
  };
}
