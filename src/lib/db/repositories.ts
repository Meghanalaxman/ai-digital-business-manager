import { newId } from "@/lib/crypto";
import { getDb } from "./index";
import type {
  AdCampaign,
  AgentLog,
  ApprovalRequest,
  AutonomySettings,
  BusinessReport,
  ContentItem,
  CreativeAsset,
  MarketingStrategy,
  OptimizationRecommendation,
  Product,
  ResearchReport,
  SalesRecord,
  WorkflowRun,
} from "@/lib/types";

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string") return (raw as T) ?? fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function toBool(val: unknown): boolean {
  return val === true || val === 1 || val === "1";
}

export function mapProductRow(r: Record<string, unknown>): Product {
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    subtitle: String(r.subtitle ?? ""),
    author: String(r.author),
    productType: r.product_type as Product["productType"],
    salesChannel: r.sales_channel as Product["salesChannel"],
    salesUrl: String(r.sales_url),
    asinOrSku: String(r.asin_or_sku ?? ""),
    priceAmount: Number(r.price_amount ?? 0),
    priceCurrency: String(r.price_currency ?? "INR"),
    targetUnits30d: Number(r.target_units_30d ?? 100),
    primaryMarket: String(r.primary_market ?? "India"),
    expansionMarkets: parseJson<string[]>(r.expansion_markets_json, []),
    brandVoice: String(r.brand_voice ?? ""),
    brandColors: parseJson(r.brand_colors_json, {
      primary: "#0F172A",
      accent: "#F59E0B",
      background: "#020617",
      text: "#F8FAFC",
    }),
    targetAudience: parseJson(r.target_audience_json, {
      segments: [],
      painPoints: [],
      desires: [],
      geoFocus: ["India"],
    }),
    bookKnowledge: parseJson(r.book_knowledge_json, {
      corePromise: "",
      targetReader: "",
      chapters: [],
      keyTakeaways: [],
      readerObjections: [],
      verifiedFacts: [],
      forbiddenClaims: [],
    }),
    status: (r.status as Product["status"]) ?? "active",
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function mapAutonomyRow(r: Record<string, unknown>): AutonomySettings {
  return {
    id: String(r.id),
    productId: String(r.product_id),
    maxDailyAdBudgetInr: Number(r.max_daily_ad_budget_inr ?? 500),
    maxMonthlyAdBudgetInr: Number(r.max_monthly_ad_budget_inr ?? 10000),
    maxDailyIgPosts: Number(r.max_daily_ig_posts ?? 2),
    autoResearch: toBool(r.auto_research),
    autoGenerateContent: toBool(r.auto_generate_content),
    autoGenerateCreatives: toBool(r.auto_generate_creatives),
    autoPrepareCampaigns: toBool(r.auto_prepare_campaigns),
    autoScheduleApprovedPosts: toBool(r.auto_schedule_approved_posts),
    autoPublishApprovedPosts: toBool(r.auto_publish_approved_posts),
    autoGenerateReports: toBool(r.auto_generate_reports),
    autoApplyLowRiskOptimizations: toBool(r.auto_apply_low_risk_optimizations),
    requireApprovalForAdLaunch: toBool(r.require_approval_for_ad_launch),
    requireApprovalForBudgetIncrease: toBool(r.require_approval_for_budget_increase),
    requireApprovalForContentPublish: toBool(r.require_approval_for_content_publish),
    activeMarkets: parseJson<string[]>(r.active_markets_json, ["IN"]),
    updatedAt: String(r.updated_at),
  };
}

export async function listProducts(): Promise<Product[]> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>("SELECT * FROM products ORDER BY created_at ASC");
  return rows.map(mapProductRow);
}

export async function getProductById(productId: string): Promise<Product | null> {
  const db = await getDb();
  const row = await db.get<Record<string, unknown>>("SELECT * FROM products WHERE id = ?", [productId]);
  return row ? mapProductRow(row) : null;
}

export async function getPrimaryProduct(): Promise<Product | null> {
  const db = await getDb();
  const row = await db.get<Record<string, unknown>>("SELECT * FROM products WHERE status = 'active' ORDER BY created_at ASC LIMIT 1");
  return row ? mapProductRow(row) : null;
}

export async function getAutonomySettings(productId: string): Promise<AutonomySettings | null> {
  const db = await getDb();
  const row = await db.get<Record<string, unknown>>("SELECT * FROM autonomy_settings WHERE product_id = ?", [productId]);
  return row ? mapAutonomyRow(row) : null;
}

export async function logAgentEvent(params: {
  productId?: string | null;
  agentName: string;
  level: AgentLog["level"];
  message: string;
  details?: Record<string, unknown> | null;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO agent_logs (id, product_id, agent_name, level, message, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      newId("log"),
      params.productId ?? null,
      params.agentName,
      params.level,
      params.message,
      params.details ? JSON.stringify(params.details) : null,
      new Date().toISOString(),
    ]
  );
}

export async function listAgentLogs(productId?: string, limit = 80): Promise<AgentLog[]> {
  const db = await getDb();
  const rows = productId
    ? await db.query<Record<string, unknown>>(
        "SELECT * FROM agent_logs WHERE product_id = ? OR product_id IS NULL ORDER BY created_at DESC LIMIT ?",
        [productId, limit]
      )
    : await db.query<Record<string, unknown>>("SELECT * FROM agent_logs ORDER BY created_at DESC LIMIT ?", [limit]);

  return rows.map((r) => ({
    id: String(r.id),
    productId: r.product_id ? String(r.product_id) : null,
    agentName: String(r.agent_name),
    level: r.level as AgentLog["level"],
    message: String(r.message),
    details: r.details_json ? parseJson<Record<string, unknown>>(r.details_json, {}) : null,
    createdAt: String(r.created_at),
  }));
}

export async function listResearchReports(productId: string, limit = 10): Promise<ResearchReport[]> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM research_reports WHERE product_id = ? ORDER BY created_at DESC LIMIT ?",
    [productId, limit]
  );
  return rows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    runId: r.run_id ? String(r.run_id) : null,
    reportDate: String(r.report_date),
    trends: parseJson(r.trends_json, []),
    painPoints: parseJson(r.pain_points_json, []),
    competitorInsights: parseJson(r.competitor_insights_json, []),
    keywordsHashtags: parseJson(r.keywords_hashtags_json, { keywords: [], hashtags: [] }),
    opportunities: parseJson(r.opportunities_json, []),
    sources: parseJson(r.sources_json, []),
    modelUsed: String(r.model_used),
    createdAt: String(r.created_at),
  }));
}

export async function listMarketingStrategies(productId: string, limit = 5): Promise<MarketingStrategy[]> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM marketing_strategies WHERE product_id = ? ORDER BY created_at DESC LIMIT ?",
    [productId, limit]
  );
  return rows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    runId: r.run_id ? String(r.run_id) : null,
    positioning: String(r.positioning),
    messagingPillars: parseJson(r.messaging_pillars_json, []),
    funnelPlan: parseJson(r.funnel_plan_json, {
      awareness: "",
      consideration: "",
      conversion: "",
      amazonConversionNote: "",
    }),
    weeklyCalendarTheme: String(r.weekly_calendar_theme),
    kpiTargets: parseJson(r.kpi_targets_json, {
      units30d: 100,
      dailyPaceTarget: 3.34,
      targetCtrPct: 1.5,
      maxCpcInr: 12,
    }),
    createdAt: String(r.created_at),
  }));
}

export async function listContentItems(productId: string, limit = 60): Promise<ContentItem[]> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM content_items WHERE product_id = ? ORDER BY created_at DESC LIMIT ?",
    [productId, limit]
  );
  return rows.map(mapContentRow);
}

export function mapContentRow(r: Record<string, unknown>): ContentItem {
  return {
    id: String(r.id),
    productId: String(r.product_id),
    runId: r.run_id ? String(r.run_id) : null,
    format: r.format as ContentItem["format"],
    variantGroup: String(r.variant_group),
    variantLabel: String(r.variant_label),
    title: String(r.title),
    hook: String(r.hook),
    caption: String(r.caption),
    cta: String(r.cta),
    hashtags: parseJson(r.hashtags_json, []),
    slides: parseJson(r.slides_json, []),
    reelScript: r.reel_script_json ? parseJson(r.reel_script_json, null) : null,
    canvaDesignId: r.canva_design_id ? String(r.canva_design_id) : null,
    canvaEditUrl: r.canva_edit_url ? String(r.canva_edit_url) : null,
    approvalStatus: r.approval_status as ContentItem["approvalStatus"],
    publishStatus: r.publish_status as ContentItem["publishStatus"],
    scheduledFor: r.scheduled_for ? String(r.scheduled_for) : null,
    publishedAt: r.published_at ? String(r.published_at) : null,
    igMediaId: r.ig_media_id ? String(r.ig_media_id) : null,
    igPermalink: r.ig_permalink ? String(r.ig_permalink) : null,
    publishError: r.publish_error ? String(r.publish_error) : null,
    metrics: r.metrics_json ? parseJson(r.metrics_json, null) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function listCreativeAssets(productId: string, limit = 60): Promise<CreativeAsset[]> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM creative_assets WHERE product_id = ? ORDER BY created_at DESC LIMIT ?",
    [productId, limit]
  );
  return rows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    contentItemId: r.content_item_id ? String(r.content_item_id) : null,
    assetType: r.asset_type as CreativeAsset["assetType"],
    aspectRatio: r.aspect_ratio as CreativeAsset["aspectRatio"],
    variantLabel: String(r.variant_label),
    promptUsed: String(r.prompt_used),
    provider: String(r.provider),
    storageKey: String(r.storage_key),
    publicUrl: String(r.public_url),
    mimeType: String(r.mime_type),
    width: Number(r.width),
    height: Number(r.height),
    storyboard: r.storyboard_json ? parseJson(r.storyboard_json, null) : null,
    metadata: parseJson(r.metadata_json, {}),
    createdAt: String(r.created_at),
  }));
}

export async function listAdCampaigns(productId: string): Promise<AdCampaign[]> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM ad_campaigns WHERE product_id = ? ORDER BY created_at DESC",
    [productId]
  );
  return rows.map(mapCampaignRow);
}

export function mapCampaignRow(r: Record<string, unknown>): AdCampaign {
  return {
    id: String(r.id),
    productId: String(r.product_id),
    runId: r.run_id ? String(r.run_id) : null,
    metaCampaignId: r.meta_campaign_id ? String(r.meta_campaign_id) : null,
    name: String(r.name),
    objective: String(r.objective),
    status: r.status as AdCampaign["status"],
    dailyBudgetInr: Number(r.daily_budget_inr),
    lifetimeBudgetInr: r.lifetime_budget_inr != null ? Number(r.lifetime_budget_inr) : null,
    startDate: String(r.start_date),
    endDate: r.end_date ? String(r.end_date) : null,
    targeting: parseJson(r.targeting_json, {
      countries: ["IN"],
      ageMin: 21,
      ageMax: 45,
      interests: [],
      languages: ["English"],
    }),
    placements: parseJson(r.placements_json, []),
    adSets: parseJson(r.ad_sets_json, []),
    ads: parseJson(r.ads_json, []),
    insights: parseJson(r.insights_json, {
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
    }),
    approvalStatus: r.approval_status as AdCampaign["approvalStatus"],
    approvedBy: r.approved_by ? String(r.approved_by) : null,
    approvedAt: r.approved_at ? String(r.approved_at) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function listApprovalRequests(productId: string): Promise<ApprovalRequest[]> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM approval_requests WHERE product_id = ? ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC",
    [productId]
  );
  return rows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    entityType: r.entity_type as ApprovalRequest["entityType"],
    entityId: String(r.entity_id),
    title: String(r.title),
    description: String(r.description),
    riskLevel: r.risk_level as ApprovalRequest["riskLevel"],
    financialImpactInr: Number(r.financial_impact_inr ?? 0),
    payload: parseJson(r.payload_json, {}),
    status: r.status as ApprovalRequest["status"],
    decisionNote: r.decision_note ? String(r.decision_note) : null,
    decidedAt: r.decided_at ? String(r.decided_at) : null,
    createdAt: String(r.created_at),
  }));
}

export async function listSalesRecords(productId: string): Promise<SalesRecord[]> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM sales_records WHERE product_id = ? ORDER BY sale_date DESC, created_at DESC",
    [productId]
  );
  return rows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    importBatchId: String(r.import_batch_id),
    saleDate: String(r.sale_date),
    marketplace: String(r.marketplace),
    orderType: String(r.order_type),
    unitsSold: Number(r.units_sold),
    unitsRefunded: Number(r.units_refunded),
    kenpPagesRead: Number(r.kenp_pages_read),
    royaltyAmount: Number(r.royalty_amount),
    currency: String(r.currency),
    royaltyInrEquiv: Number(r.royalty_inr_equiv),
    attributionTag: r.attribution_tag ? String(r.attribution_tag) : null,
    createdAt: String(r.created_at),
  }));
}

export async function listOptimizations(productId: string): Promise<OptimizationRecommendation[]> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM optimization_recommendations WHERE product_id = ? ORDER BY created_at DESC",
    [productId]
  );
  return rows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    runId: r.run_id ? String(r.run_id) : null,
    category: r.category as OptimizationRecommendation["category"],
    priority: r.priority as OptimizationRecommendation["priority"],
    title: String(r.title),
    diagnosis: String(r.diagnosis),
    recommendedAction: String(r.recommended_action),
    expectedImpact: String(r.expected_impact),
    requiresApproval: toBool(r.requires_approval),
    autoExecutable: toBool(r.auto_executable),
    status: r.status as OptimizationRecommendation["status"],
    actionPayload: parseJson(r.action_payload_json, {}),
    createdAt: String(r.created_at),
  }));
}

export async function listBusinessReports(productId: string): Promise<BusinessReport[]> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM business_reports WHERE product_id = ? ORDER BY created_at DESC LIMIT 20",
    [productId]
  );
  return rows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    periodType: r.period_type as BusinessReport["periodType"],
    periodStart: String(r.period_start),
    periodEnd: String(r.period_end),
    summaryMarkdown: String(r.summary_markdown),
    metrics: parseJson(r.metrics_json, {}),
    createdAt: String(r.created_at),
  }));
}

export async function listWorkflowRuns(productId: string, limit = 10): Promise<WorkflowRun[]> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM workflow_runs WHERE product_id = ? ORDER BY started_at DESC LIMIT ?",
    [productId, limit]
  );
  return rows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    triggerType: r.trigger_type as WorkflowRun["triggerType"],
    currentStep: Number(r.current_step),
    status: r.status as WorkflowRun["status"],
    stepsState: parseJson(r.steps_state_json, []),
    summary: String(r.summary ?? ""),
    startedAt: String(r.started_at),
    completedAt: r.completed_at ? String(r.completed_at) : null,
  }));
}
