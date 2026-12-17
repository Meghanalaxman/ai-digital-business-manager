import { newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { logAgentEvent, mapCampaignRow } from "@/lib/db/repositories";
import { generateStructuredJson } from "@/lib/integrations/llm";
import {
  assertWithinBudgetCap,
  createPausedMetaCampaign,
  fetchMetaCampaignInsights,
  getMetaAdsCredentials,
  setMetaCampaignStatus,
} from "@/lib/integrations/meta-ads";
import type {
  AdCampaign,
  AutonomySettings,
  CreativeAsset,
  MarketingStrategy,
  Product,
} from "@/lib/types";

export async function runMetaAdsPreparationAgent(params: {
  product: Product;
  strategy: MarketingStrategy;
  creatives: CreativeAsset[];
  settings: AutonomySettings;
  runId?: string | null;
}): Promise<AdCampaign> {
  const { product, strategy, creatives, settings, runId = null } = params;
  const recommendedDailyBudget = Math.min(250, settings.maxDailyAdBudgetInr);

  const result = await generateStructuredJson<{
    name: string;
    objective: string;
    targeting: AdCampaign["targeting"];
    placements: string[];
    adSets: AdCampaign["adSets"];
    ads: AdCampaign["ads"];
  }>({
    systemPrompt: `You are a Meta Ads Specialist preparing a conversion-focused Amazon Kindle book traffic campaign.
NEVER violate Amazon/Meta ad policies (no misleading income guarantees). Return JSON only.`,
    userPrompt: JSON.stringify({
      product: {
        title: product.title,
        author: product.author,
        price: `${product.priceAmount} ${product.priceCurrency}`,
        salesUrl: product.salesUrl,
        primaryMarket: product.primaryMarket,
        activeMarkets: settings.activeMarkets,
      },
      dailyBudgetInr: recommendedDailyBudget,
      strategy: strategy.positioning,
      availableCreativeIds: creatives.map((c) => ({ id: c.id, ratio: c.aspectRatio, variant: c.variantLabel })),
      requiredOutputShape: {
        name: "string",
        objective: "OUTCOME_TRAFFIC",
        targeting: {
          countries: ["IN"],
          ageMin: 21,
          ageMax: 42,
          interests: ["string"],
          languages: ["English"],
        },
        placements: ["instagram_stream", "instagram_stories", "instagram_reels"],
        adSets: [
          {
            name: "string",
            optimizationGoal: "LINK_CLICKS",
            billingEvent: "IMPRESSIONS",
            dailyBudgetInr: recommendedDailyBudget,
            audienceLabel: "string",
          },
        ],
        ads: [
          {
            variant: "A",
            headline: "string",
            primaryText: "string",
            description: "string",
            ctaType: "LEARN_MORE",
            destinationUrl: product.salesUrl,
            creativeAssetId: creatives[0]?.id ?? "",
          },
        ],
      },
    }),
    fallback: () => ({
      name: `${product.title} — India Launch Traffic Test (${new Date().toISOString().slice(0, 10)})`,
      objective: "OUTCOME_TRAFFIC",
      targeting: {
        countries: settings.activeMarkets.length > 0 ? settings.activeMarkets : ["IN"],
        ageMin: 21,
        ageMax: 42,
        interests: [
          "Artificial intelligence",
          "Freelancing",
          "Entrepreneurship",
          "Digital marketing",
          "Software engineering",
          "Amazon Kindle",
        ],
        languages: ["English"],
      },
      placements: ["instagram_stream", "instagram_stories", "instagram_reels"],
      adSets: [
        {
          name: "IN - Tech Builders & Freelancers (21-38)",
          optimizationGoal: "LINK_CLICKS",
          billingEvent: "IMPRESSIONS",
          dailyBudgetInr: Math.round(recommendedDailyBudget * 0.6),
          audienceLabel: "India Metro + Tier-1 AI & Freelance Interests",
        },
        {
          name: "IN - Digital Marketers & Solo Founders (24-42)",
          optimizationGoal: "LINK_CLICKS",
          billingEvent: "IMPRESSIONS",
          dailyBudgetInr: Math.round(recommendedDailyBudget * 0.4),
          audienceLabel: "Marketing Consultants & Startup Interests",
        },
      ],
      ads: [
        {
          variant: "A",
          headline: `Read "${product.title}" on Kindle`,
          primaryText: `Go from absolute zero to launching a real AI automation agency. "${product.title}" by ${product.author} packs 32 chapters, 19 hands-on tutorials (n8n, Make, Zapier, WhatsApp API), 10 client projects, and 105 prompts.`,
          description: `Available on Amazon Kindle India — Instant download`,
          ctaType: "LEARN_MORE",
          destinationUrl: product.salesUrl,
          creativeAssetId: creatives[0]?.id,
        },
        {
          variant: "B",
          headline: "Launch Your AI Agency Blueprint",
          primaryText: `Stop selling one-off AI prompts by the hour. Discover how solo builders package repeatable AI workflows into predictable client retainers in "${product.title}".`,
          description: `By ${product.author} • Amazon Kindle eBook`,
          ctaType: "SHOP_NOW",
          destinationUrl: product.salesUrl,
          creativeAssetId: creatives[1]?.id ?? creatives[0]?.id,
        },
      ],
    }),
  });

  const id = newId("cmp");
  const now = new Date().toISOString();
  const startDate = now.slice(0, 10);
  const initialInsights: AdCampaign["insights"] = {
    impressions: 0,
    reach: 0,
    clicks: 0,
    linkClicks: 0,
    ctr: 0,
    cpcInr: 0,
    cpmInr: 0,
    spendInr: 0,
    frequency: 0,
    conversionsReported: 0,
    source: "none",
    lastSyncedAt: null,
  };

  const db = await getDb();
  // Always created in PENDING_APPROVAL — NEVER ACTIVE without explicit user approval!
  await db.execute(
    `INSERT INTO ad_campaigns (
      id, product_id, run_id, meta_campaign_id, name, objective, status, daily_budget_inr,
      lifetime_budget_inr, start_date, end_date, targeting_json, placements_json, ad_sets_json,
      ads_json, insights_json, approval_status, created_at, updated_at
    ) VALUES (?, ?, ?, NULL, ?, ?, 'PENDING_APPROVAL', ?, NULL, ?, NULL, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
    [
      id,
      product.id,
      runId,
      result.data.name || `${product.title} — Meta Ads Campaign`,
      result.data.objective || "OUTCOME_TRAFFIC",
      recommendedDailyBudget,
      startDate,
      JSON.stringify(result.data.targeting ?? { countries: ["IN"], ageMin: 21, ageMax: 42, interests: [], languages: ["English"] }),
      JSON.stringify(result.data.placements ?? ["instagram_stream", "instagram_stories", "instagram_reels"]),
      JSON.stringify(result.data.adSets ?? []),
      JSON.stringify(result.data.ads ?? []),
      JSON.stringify(initialInsights),
      now,
      now,
    ]
  );

  // Create high-risk spend ApprovalRequest
  await db.execute(
    `INSERT INTO approval_requests (
      id, product_id, entity_type, entity_id, title, description, risk_level, financial_impact_inr, payload_json, status, created_at
    ) VALUES (?, ?, 'ad_campaign', ?, ?, ?, 'high_spend', ?, ?, 'pending', ?)`,
    [
      newId("apr"),
      product.id,
      id,
      `Approve & Launch Meta Ad Campaign: ${result.data.name}`,
      `Daily budget ₹${recommendedDailyBudget}/day (within ₹${settings.maxDailyAdBudgetInr}/day cap). Targets ${result.data.targeting.countries.join(", ")} across IG Feed, Stories & Reels. Will NOT spend until approved.`,
      recommendedDailyBudget,
      JSON.stringify({
        campaignId: id,
        dailyBudgetInr: recommendedDailyBudget,
        targeting: result.data.targeting,
      }),
      now,
    ]
  );

  await logAgentEvent({
    productId: product.id,
    agentName: "MetaAdsAgent",
    level: "info",
    message: `Prepared Meta Ads campaign "${result.data.name}" (₹${recommendedDailyBudget}/day) in PENDING_APPROVAL state. Awaiting human approval before launch or spend.`,
    details: { campaignId: id, dailyBudgetInr: recommendedDailyBudget },
  });

  return {
    id,
    productId: product.id,
    runId,
    metaCampaignId: null,
    name: result.data.name,
    objective: result.data.objective,
    status: "PENDING_APPROVAL",
    dailyBudgetInr: recommendedDailyBudget,
    lifetimeBudgetInr: null,
    startDate,
    endDate: null,
    targeting: result.data.targeting,
    placements: result.data.placements,
    adSets: result.data.adSets,
    ads: result.data.ads,
    insights: initialInsights,
    approvalStatus: "pending",
    approvedBy: null,
    approvedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Executes approved campaign activation ONLY after verifying human approval and budget caps.
 */
export async function launchApprovedCampaign(params: {
  campaignId: string;
  settings: AutonomySettings;
  approvedBy: string;
  explicitApproval: boolean;
}): Promise<{ status: AdCampaign["status"]; metaCampaignId: string | null; note: string }> {
  if (!params.explicitApproval) {
    throw new Error("Meta Ads launch blocked: explicit human approval is required.");
  }

  const db = await getDb();
  const row = await db.get<Record<string, unknown>>(
    "SELECT * FROM ad_campaigns WHERE id = ?",
    [params.campaignId]
  );
  if (!row) throw new Error("Campaign not found.");
  const campaign = mapCampaignRow(row);

  // Sum existing active daily budgets (excluding this campaign)
  const activeRows = await db.query<{ daily_budget_inr: number; insights_json: string }>(
    "SELECT daily_budget_inr, insights_json FROM ad_campaigns WHERE product_id = ? AND status = 'ACTIVE' AND id != ?",
    [campaign.productId, campaign.id]
  );
  const existingActiveDaily = activeRows.reduce((s, r) => s + Number(r.daily_budget_inr ?? 0), 0);
  const currentMonthSpend = activeRows.reduce((s, r) => {
    try {
      const ins = JSON.parse(r.insights_json) as { spendInr?: number };
      return s + Number(ins.spendInr ?? 0);
    } catch {
      return s;
    }
  }, 0);

  // Hard budget guardrail check
  assertWithinBudgetCap({
    requestedDailyBudgetInr: campaign.dailyBudgetInr,
    existingActiveDailyBudgetInr: existingActiveDaily,
    currentMonthSpendInr: currentMonthSpend,
    settings: params.settings,
  });

  const now = new Date().toISOString();
  const creds = await getMetaAdsCredentials();
  let metaCampaignId = campaign.metaCampaignId;
  let note = "";

  if (creds) {
    let createdAdSetIds: string[] = [];
    let createdAdIds: string[] = [];
    if (!metaCampaignId) {
      const creativeId = campaign.ads[0]?.creativeAssetId;
      let creativeUrl: string | null = null;
      if (creativeId) {
        const asset = await db.get<{ public_url: string }>(
          "SELECT public_url FROM creative_assets WHERE id = ?",
          [creativeId]
        );
        if (asset?.public_url) {
          const baseUrl = (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
          creativeUrl = asset.public_url.startsWith("http")
            ? asset.public_url
            : `${baseUrl}${asset.public_url}`;
        }
      }
      const created = await createPausedMetaCampaign(campaign, creativeUrl);
      metaCampaignId = created.metaCampaignId;
      createdAdSetIds = created.metaAdSetIds;
      createdAdIds = created.metaAdIds;
    }
    await setMetaCampaignStatus({
      metaCampaignId,
      status: "ACTIVE",
      explicitHumanApproval: true,
    });
    for (const adSetId of createdAdSetIds) {
      await setMetaCampaignStatus({
        metaCampaignId: adSetId,
        status: "ACTIVE",
        explicitHumanApproval: true,
      });
    }
    for (const adId of createdAdIds) {
      await setMetaCampaignStatus({
        metaCampaignId: adId,
        status: "ACTIVE",
        explicitHumanApproval: true,
      });
    }
    note = `Launched live on Meta Marketing API (Campaign ID: ${metaCampaignId}, AdSets: ${createdAdSetIds.length}, Ads: ${createdAdIds.length}).`;
  } else {
    note =
      "Campaign approved and marked ACTIVE internally. Connect Meta Ads via official OAuth in Integrations to push live to Meta Ads Manager.";
  }

  await db.execute(
    `UPDATE ad_campaigns
     SET status = 'ACTIVE', meta_campaign_id = ?, approval_status = 'approved', approved_by = ?, approved_at = ?, updated_at = ?
     WHERE id = ?`,
    [metaCampaignId, params.approvedBy, now, now, campaign.id]
  );

  await logAgentEvent({
    productId: campaign.productId,
    agentName: "MetaAdsAgent",
    level: "success",
    message: `Approved campaign "${campaign.name}" (₹${campaign.dailyBudgetInr}/day). ${note}`,
  });

  return { status: "ACTIVE", metaCampaignId, note };
}

export async function syncMetaCampaignsInsights(productId: string): Promise<number> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM ad_campaigns WHERE product_id = ? AND meta_campaign_id IS NOT NULL",
    [productId]
  );

  let synced = 0;
  for (const row of rows) {
    const cmp = mapCampaignRow(row);
    if (!cmp.metaCampaignId) continue;
    const insights = await fetchMetaCampaignInsights(cmp.metaCampaignId);
    if (insights) {
      await db.execute(
        "UPDATE ad_campaigns SET insights_json = ?, updated_at = ? WHERE id = ?",
        [JSON.stringify(insights), new Date().toISOString(), cmp.id]
      );
      synced += 1;
    }
  }
  return synced;
}
