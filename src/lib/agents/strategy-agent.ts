import { newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { logAgentEvent } from "@/lib/db/repositories";
import { generateStructuredJson } from "@/lib/integrations/llm";
import type { MarketingStrategy, Product, ResearchReport } from "@/lib/types";

export async function runStrategyAgent(params: {
  product: Product;
  research: ResearchReport;
  runId?: string | null;
}): Promise<MarketingStrategy> {
  const { product, research, runId = null } = params;
  const dailyPace = Number((product.targetUnits30d / 30).toFixed(2));

  type StrategyPayload = Pick<
    MarketingStrategy,
    "positioning" | "messagingPillars" | "funnelPlan" | "weeklyCalendarTheme" | "kpiTargets"
  >;

  const result = await generateStructuredJson<StrategyPayload>({
    systemPrompt: `You are a Chief Digital Marketing Strategist specializing in Amazon Kindle books and Meta/Instagram acquisition in India & global markets. Return JSON only.`,
    userPrompt: JSON.stringify({
      task: "Build an actionable weekly marketing strategy to reach 30-day ebook unit goals.",
      product: {
        title: product.title,
        author: product.author,
        price: `${product.priceAmount} ${product.priceCurrency}`,
        salesUrl: product.salesUrl,
        targetUnits30d: product.targetUnits30d,
        primaryMarket: product.primaryMarket,
        bookKnowledge: product.bookKnowledge,
      },
      latestResearch: {
        trends: research.trends,
        painPoints: research.painPoints,
        opportunities: research.opportunities,
      },
      requiredOutputShape: {
        positioning: "string",
        messagingPillars: [{ pillar: "string", angle: "string", proofPoint: "string" }],
        funnelPlan: {
          awareness: "string",
          consideration: "string",
          conversion: "string",
          amazonConversionNote: "string",
        },
        weeklyCalendarTheme: "string",
        kpiTargets: {
          units30d: product.targetUnits30d,
          dailyPaceTarget: dailyPace,
          targetCtrPct: 1.8,
          maxCpcInr: 10,
        },
      },
    }),
    fallback: () => ({
      positioning: `Position "${product.title}" by ${product.author} as the practical, zero-fluff India-first & global-ready field manual for turning AI skills into a structured service agency—at a fraction of cohort course costs.`,
      messagingPillars: [
        {
          pillar: "Skill-to-Offer Translation",
          angle: "Stop selling AI prompts or random demos—package repeatable business outcomes.",
          proofPoint: product.bookKnowledge.chapters[1] || "Dedicated offer & niche design framework.",
        },
        {
          pillar: "Pricing & Retainer Clarity",
          angle: "Move from underpriced one-off freelance tasks to predictable client retainers.",
          proofPoint: product.bookKnowledge.chapters[3] || "Pricing, packaging, and retainer structures.",
        },
        {
          pillar: "Lean Client Acquisition",
          angle: "Practical outreach and authority workflows for solo builders without ad-agency overhead.",
          proofPoint: product.bookKnowledge.chapters[4] || "Client acquisition & outreach playbooks.",
        },
      ],
      funnelPlan: {
        awareness: "High-save Instagram carousels & 30s Reels tackling AI freelancer pain points + Meta Ads Traffic/Engagement campaigns across India tech hubs.",
        consideration: "Chapter breakdowns, reader objection answers, and swipe-worthy checklists linking to bio / ad destination.",
        conversion: `Direct click-through to Amazon Kindle (${product.salesUrl}) highlighting instant Kindle delivery, transparent pricing, and clear chapter roadmap.`,
        amazonConversionNote:
          "Because Amazon Kindle does not natively fire Meta Pixel purchase events back to Meta Ads Manager, track CTR, CPC, link clicks, and Amazon Attribution tags alongside daily KDP CSV unit imports.",
      },
      weeklyCalendarTheme: "From AI Tinkerer to Agency Owner: 7-Day Launch & Client Readiness Sprint",
      kpiTargets: {
        units30d: product.targetUnits30d,
        dailyPaceTarget: dailyPace,
        targetCtrPct: 1.8,
        maxCpcInr: 10,
      },
    }),
  });

  const id = newId("strat");
  const now = new Date().toISOString();
  const positioning =
    typeof result.data?.positioning === "string" && result.data.positioning
      ? result.data.positioning
      : `Position "${product.title}" by ${product.author} as the practical 32-chapter AI automation agency handbook.`;
  const weeklyTheme =
    typeof result.data?.weeklyCalendarTheme === "string" && result.data.weeklyCalendarTheme
      ? result.data.weeklyCalendarTheme
      : "From AI Tinkerer to Agency Owner: 7-Day Launch Sprint";
  const pillars = Array.isArray(result.data?.messagingPillars) ? result.data.messagingPillars : [];
  const funnelPlan = result.data?.funnelPlan ?? {
    awareness: "Instagram carousels & Reels",
    consideration: "Tutorial & project breakdowns",
    conversion: product.salesUrl,
    amazonConversionNote: "Track clicks and import Amazon KDP CSVs.",
  };
  const kpiTargets = result.data?.kpiTargets ?? {
    units30d: product.targetUnits30d,
    dailyPaceTarget: dailyPace,
    targetCtrPct: 1.8,
    maxCpcInr: 10,
  };

  await (await getDb()).execute(
    `INSERT INTO marketing_strategies
     (id, product_id, run_id, positioning, messaging_pillars_json, funnel_plan_json, weekly_calendar_theme, kpi_targets_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      product.id,
      runId,
      positioning,
      JSON.stringify(pillars),
      JSON.stringify(funnelPlan),
      weeklyTheme,
      JSON.stringify(kpiTargets),
      now,
    ]
  );

  await logAgentEvent({
    productId: product.id,
    agentName: "StrategyAgent",
    level: "success",
    message: `Created marketing strategy "${weeklyTheme}" targeting ${product.targetUnits30d} units in 30 days (${dailyPace}/day pace).`,
    details: { strategyId: id },
  });

  return {
    id,
    productId: product.id,
    runId,
    positioning,
    messagingPillars: pillars,
    funnelPlan,
    weeklyCalendarTheme: weeklyTheme,
    kpiTargets,
    createdAt: now,
  };
}
