import { newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import {
  listAdCampaigns,
  listContentItems,
  logAgentEvent,
} from "@/lib/db/repositories";
import { generateStructuredJson } from "@/lib/integrations/llm";
import type {
  AutonomySettings,
  OptimizationRecommendation,
  Product,
} from "@/lib/types";
import { computeSalesAndAdsAnalytics } from "./sales-analytics-agent";

export async function runOptimizationAgent(params: {
  product: Product;
  settings: AutonomySettings;
  runId?: string | null;
}): Promise<OptimizationRecommendation[]> {
  const { product, settings, runId = null } = params;
  const analytics = await computeSalesAndAdsAnalytics(product);
  const campaigns = await listAdCampaigns(product.id);
  const content = await listContentItems(product.id);

  type OptDraft = {
    category: OptimizationRecommendation["category"];
    priority: OptimizationRecommendation["priority"];
    title: string;
    diagnosis: string;
    recommendedAction: string;
    expectedImpact: string;
    requiresApproval: boolean;
    autoExecutable: boolean;
    actionPayload: Record<string, unknown>;
  };

  const result = await generateStructuredJson<{ recommendations: OptDraft[] }>({
    systemPrompt: `You are an Optimization Agent for a digital book marketing platform.
Analyze actual campaign performance, content pipeline status, and KDP sales pace.
Never invent metrics that don't exist in the input. Respect spend guardrails (any budget increase or ad launch MUST set requiresApproval: true, autoExecutable: false). Return JSON: { "recommendations": [...] }`,
    userPrompt: JSON.stringify({
      product: {
        title: product.title,
        targetUnits30d: product.targetUnits30d,
        priceInr: product.priceAmount,
      },
      analytics,
      campaigns: campaigns.map((c) => ({
        id: c.id,
        name: c.name,
        status: c.status,
        dailyBudgetInr: c.dailyBudgetInr,
        insights: c.insights,
      })),
      contentSummary: {
        total: content.length,
        published: content.filter((c) => c.publishStatus === "published").length,
        pendingApproval: content.filter((c) => c.approvalStatus === "pending_approval").length,
      },
      requiredOutputShape: {
        recommendations: [
          {
            category: "creative | caption | audience | budget | schedule | funnel",
            priority: "high | medium | low",
            title: "string",
            diagnosis: "string",
            recommendedAction: "string",
            expectedImpact: "string",
            requiresApproval: true,
            autoExecutable: false,
            actionPayload: {},
          },
        ],
      },
    }),
    fallback: () => {
      const recs: OptDraft[] = [];

      const weakCampaigns = campaigns.filter(
        (c) => c.status === "ACTIVE" && c.insights.impressions > 500 && c.insights.ctr < 1.0
      );
      if (weakCampaigns.length > 0) {
        recs.push({
          category: "creative",
          priority: "high",
          title: `Refresh low-CTR ad creative for "${weakCampaigns[0].name}"`,
          diagnosis: `CTR is ${weakCampaigns[0].insights.ctr.toFixed(2)}% (< 1.0% benchmark) over ${weakCampaigns[0].insights.impressions} impressions.`,
          recommendedAction: "Test Variant B hook focusing on 'Outcome-based AI Agency Retainers' with 4:5 portrait creative.",
          expectedImpact: "Target +0.5% to +1.0% CTR lift and lower CPC.",
          requiresApproval: true,
          autoExecutable: false,
          actionPayload: { campaignId: weakCampaigns[0].id, action: "swap_creative_variant" },
        });
      }

      if (analytics.totalNetUnits === 0) {
        recs.push({
          category: "funnel",
          priority: "high",
          title: "Add Amazon Attribution & import first KDP CSV baseline",
          diagnosis: "0 imported KDP units in workspace; reliable ROAS optimization requires KDP CSV imports and tagged Amazon links.",
          recommendedAction: "Use tagged Amazon URLs in Instagram bio & Meta Ads, and upload your weekly KDP Orders CSV report.",
          expectedImpact: "Enables true attributed ROAS calculation without guesswork.",
          requiresApproval: false,
          autoExecutable: false,
          actionPayload: { action: "setup_kdp_attribution" },
        });
      }

      const pendingContent = content.filter((c) => c.approvalStatus === "pending_approval").length;
      if (pendingContent > 0) {
        recs.push({
          category: "schedule",
          priority: "medium",
          title: `Review ${pendingContent} queued Instagram post(s) for consistent daily cadence`,
          diagnosis: `${pendingContent} generated posts are waiting in the Approvals Queue.`,
          recommendedAction: "Approve at least 1 post/day for the next 7 days so the Instagram Publishing Agent maintains steady organic reach.",
          expectedImpact: "Maintains 1–2 posts/day consistency toward the 100-unit 30-day goal.",
          requiresApproval: true,
          autoExecutable: false,
          actionPayload: { pendingCount: pendingContent },
        });
      }

      recs.push({
        category: "caption",
        priority: "medium",
        title: "Add objection-handling carousel variant for solo Indian builders",
        diagnosis: "Readers often hesitate thinking they need ML engineering backgrounds before starting an AI agency.",
        recommendedAction: "Generate an A/B caption & carousel emphasizing non-ML workflow packaging from Chapter 3.",
        expectedImpact: "Improves link-click intent before landing on Amazon Kindle.",
        requiresApproval: false,
        autoExecutable: true,
        actionPayload: { action: "generate_objection_variant" },
      });

      return { recommendations: recs };
    },
  });

  const db = await getDb();
  const created: OptimizationRecommendation[] = [];
  const now = new Date().toISOString();

  for (const rec of result.data.recommendations ?? []) {
    const id = newId("opt");
    // Enforce hard safety rule: budget/campaign/launch recommendations ALWAYS require approval
    const forceApproval =
      rec.category === "budget" || rec.requiresApproval || !settings.autoApplyLowRiskOptimizations;

    const status: OptimizationRecommendation["status"] =
      !forceApproval && rec.autoExecutable ? "applied" : "open";

    await db.execute(
      `INSERT INTO optimization_recommendations (
        id, product_id, run_id, category, priority, title, diagnosis, recommended_action,
        expected_impact, requires_approval, auto_executable, status, action_payload_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        product.id,
        runId,
        rec.category,
        rec.priority,
        rec.title,
        rec.diagnosis,
        rec.recommendedAction,
        rec.expectedImpact,
        forceApproval ? 1 : 0,
        rec.autoExecutable ? 1 : 0,
        status,
        JSON.stringify(rec.actionPayload ?? {}),
        now,
      ]
    );

    created.push({
      id,
      productId: product.id,
      runId,
      category: rec.category,
      priority: rec.priority,
      title: rec.title,
      diagnosis: rec.diagnosis,
      recommendedAction: rec.recommendedAction,
      expectedImpact: rec.expectedImpact,
      requiresApproval: forceApproval,
      autoExecutable: rec.autoExecutable,
      status,
      actionPayload: rec.actionPayload ?? {},
      createdAt: now,
    });
  }

  await logAgentEvent({
    productId: product.id,
    agentName: "OptimizationAgent",
    level: "success",
    message: `Generated ${created.length} optimization recommendation(s) (${created.filter((r) => r.status === "applied").length} low-risk auto-applied).`,
  });

  return created;
}
