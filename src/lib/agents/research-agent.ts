import { newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { logAgentEvent } from "@/lib/db/repositories";
import { generateStructuredJson } from "@/lib/integrations/llm";
import type { Product, ResearchReport } from "@/lib/types";

interface TrendSignal {
  source: string;
  url: string;
  title: string;
  fetchedAt: string;
  live: boolean;
}

async function fetchLegitimateTrendSignals(): Promise<TrendSignal[]> {
  const now = new Date().toISOString();
  const signals: TrendSignal[] = [];

  // 1. Official public Hacker News Algolia API (legitimate, rate-limit friendly, no scraping)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      "https://hn.algolia.com/api/v1/search?query=AI%20agency%20automation&tags=story&hitsPerPage=5",
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as { hits?: Array<{ title?: string; url?: string; objectID?: string }> };
      for (const hit of json.hits ?? []) {
        if (hit.title) {
          signals.push({
            source: "Hacker News Algolia API",
            url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID ?? ""}`,
            title: hit.title,
            fetchedAt: now,
            live: true,
          });
        }
      }
    }
  } catch {
    // Network unavailable or timeout — handled gracefully
  }

  // 2. Public Reddit JSON feed (respecting rate limit & descriptive User-Agent)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch("https://www.reddit.com/r/AI_Agents/hot.json?limit=5", {
      headers: { "User-Agent": "BookPilotAI-ResearchAgent/1.0" },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        data?: { children?: Array<{ data?: { title?: string; permalink?: string } }> };
      };
      for (const child of json.data?.children ?? []) {
        if (child.data?.title) {
          signals.push({
            source: "Reddit r/AI_Agents JSON",
            url: `https://www.reddit.com${child.data.permalink ?? ""}`,
            title: child.data.title,
            fetchedAt: now,
            live: true,
          });
        }
      }
    }
  } catch {
    // Offline/blocked gracefully
  }

  return signals;
}

export async function runResearchAgent(params: {
  product: Product;
  runId?: string | null;
}): Promise<ResearchReport> {
  const { product, runId = null } = params;
  const signals = await fetchLegitimateTrendSignals();
  const reportDate = new Date().toISOString().slice(0, 10);

  const systemPrompt = `You are a Senior Market Research Agent for a digital publishing business.
Strictly ground every insight in the provided product profile and legitimate signals.
Never invent fake sales statistics or fake testimonials. Return valid JSON only.`;

  const userPrompt = JSON.stringify({
    task: "Produce a daily market, audience, competitor, keyword, and content opportunity report.",
    product: {
      title: product.title,
      author: product.author,
      type: product.productType,
      primaryMarket: product.primaryMarket,
      expansionMarkets: product.expansionMarkets,
      targetAudience: product.targetAudience,
      bookKnowledge: product.bookKnowledge,
      salesUrl: product.salesUrl,
    },
    liveSignals: signals,
    requiredOutputShape: {
      trends: [{ topic: "string", signal: "string", relevanceScore: 90, angle: "string" }],
      painPoints: [{ segment: "string", pain: "string", urgency: "High", hookIdea: "string" }],
      competitorInsights: [{ archetype: "string", positioning: "string", gapOpportunity: "string" }],
      keywordsHashtags: { keywords: ["string"], hashtags: ["#string"] },
      opportunities: [{ title: "string", channel: "Instagram | Meta Ads", priority: "high", rationale: "string" }],
    },
  });

  type ResearchPayload = Pick<
    ResearchReport,
    "trends" | "painPoints" | "competitorInsights" | "keywordsHashtags" | "opportunities"
  >;

  const result = await generateStructuredJson<ResearchPayload>({
    systemPrompt,
    userPrompt,
    fallback: () => ({
      trends: [
        {
          topic: "Outcome-based AI workflow retainers over generic prompt packs",
          signal: signals[0]?.title || "SMBs in India & globally are paying for automated lead capture and support workflows rather than DIY AI tutorials.",
          relevanceScore: 94,
          angle: `Tie directly to ${product.title}'s core framework on packaging repeatable AI workflows into client retainers.`,
        },
        {
          topic: "Freelancer-to-Agency transition in Indian tech hubs",
          signal: "Solo developers and marketers in Bengaluru, Mumbai, Delhi NCR, and Tier-2 cities are seeking structured playbooks to move from hourly gigs to ₹50k–₹2L/mo retainers.",
          relevanceScore: 91,
          angle: "Break down the exact pricing & niche selection mindset taught in the book.",
        },
        {
          topic: "Practical AI literacy vs hype fatigue",
          signal: "Audiences increasingly reject 'get rich overnight with AI' claims and engage with transparent step-by-step execution frameworks.",
          relevanceScore: 88,
          angle: "Lead with honest, grounded client-delivery systems and beginner-accessible roadmaps.",
        },
      ],
      painPoints: [
        {
          segment: "Indian Developers & Tech Freelancers",
          pain: "Know how to build with AI APIs/no-code tools, but have no idea how to pick a niche, price an offer, or close their first business client.",
          urgency: "High",
          hookIdea: "You don't have an AI skill problem—you have an offer & positioning problem.",
        },
        {
          segment: "Digital Marketers & Consultants",
          pain: "Client retainers are getting squeezed; want to add high-margin AI automation services without hiring engineers.",
          urgency: "High",
          hookIdea: "3 repeatable AI workflows any solo marketer can package this month.",
        },
        {
          segment: "Aspiring Solo Founders",
          pain: "Overwhelmed by daily new AI tools and paralyzed on what first service to launch.",
          urgency: "Medium",
          hookIdea: "Stop chasing 50 AI tools. Build 1 agency offer that solves 1 costly business bottleneck.",
        },
      ],
      competitorInsights: [
        {
          archetype: "High-ticket ₹25,000+ AI Agency Cohorts",
          positioning: "Promise mentorship + templates at steep upfront prices with heavy webinar funnels.",
          gapOpportunity: `${product.title} (${product.priceCurrency} ${product.priceAmount} on Kindle) delivers 32 chapters, 19 tool tutorials, 10 client projects, and 105 prompts at a fraction of cohort pricing.`,
        },
        {
          archetype: "US-centric YouTube AI Gurus",
          positioning: "Focus solely on US cold-calling scripts and high US retainer benchmarks.",
          gapOpportunity: "Speak directly to Indian builders (plus global remote delivery) with practical, realistic execution.",
        },
      ],
      keywordsHashtags: {
        keywords: [
          "AI agency business India",
          "how to start an AI automation agency",
          "AI freelancer to agency owner",
          "AI service business pricing",
          "ZERO TO AI AGENCY OWNER",
        ],
        hashtags: [
          "#AIAgency",
          "#AIAutomation",
          "#AIEntrepreneur",
          "#IndiaTech",
          "#FreelanceToAgency",
          "#DigitalBusiness",
          "#BuildInPublic",
          "#KindleIndia",
        ],
      },
      opportunities: [
        {
          title: "Carousel: 'Why 90% of AI Freelancers Stay Stuck at Hourly Pay (And the Agency Shift)'",
          channel: "Instagram",
          priority: "high",
          rationale: "Directly addresses developer/freelancer pain point with high save-rate educational slides.",
        },
        {
          title: "Meta Ads Traffic Test: India Metro & Tier-1 Tech Builders (₹250/day)",
          channel: "Meta Ads",
          priority: "high",
          rationale: "Low-cost Amazon Kindle impulse purchase point converts best with problem-agitate-blueprint ad copy.",
        },
        {
          title: "Reel Script: '3 Things You Need Before Calling Yourself an AI Agency'",
          channel: "Instagram",
          priority: "medium",
          rationale: "Short-form 30s authority reel driving profile visits and Kindle link clicks.",
        },
      ],
    }),
  });

  const id = newId("res");
  const now = new Date().toISOString();
  const sources = [
    ...signals.map((s) => ({ name: s.source, url: s.url, fetchedAt: s.fetchedAt, live: s.live })),
    {
      name: `Product Grounding (${product.title})`,
      url: product.salesUrl,
      fetchedAt: now,
      live: true,
    },
  ];

  await (await getDb()).execute(
    `INSERT INTO research_reports
     (id, product_id, run_id, report_date, trends_json, pain_points_json, competitor_insights_json, keywords_hashtags_json, opportunities_json, sources_json, model_used, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      product.id,
      runId,
      reportDate,
      JSON.stringify(result.data.trends ?? []),
      JSON.stringify(result.data.painPoints ?? []),
      JSON.stringify(result.data.competitorInsights ?? []),
      JSON.stringify(result.data.keywordsHashtags ?? { keywords: [], hashtags: [] }),
      JSON.stringify(result.data.opportunities ?? []),
      JSON.stringify(sources),
      `${result.provider}:${result.model}`,
      now,
    ]
  );

  await logAgentEvent({
    productId: product.id,
    agentName: "ResearchAgent",
    level: "success",
    message: `Generated daily market research report (${signals.length} live trend signals, ${result.data.opportunities?.length ?? 0} opportunities).`,
    details: { reportId: id, model: `${result.provider}:${result.model}` },
  });

  return {
    id,
    productId: product.id,
    runId,
    reportDate,
    trends: result.data.trends ?? [],
    painPoints: result.data.painPoints ?? [],
    competitorInsights: result.data.competitorInsights ?? [],
    keywordsHashtags: result.data.keywordsHashtags ?? { keywords: [], hashtags: [] },
    opportunities: result.data.opportunities ?? [],
    sources,
    modelUsed: `${result.provider}:${result.model}`,
    createdAt: now,
  };
}
