export type ProductType = "ebook" | "course" | "template" | "digital_download" | "other";
export type SalesChannel = "amazon_kdp" | "gumroad" | "shopify" | "stripe" | "other";

export interface BookKnowledge {
  corePromise: string;
  targetReader: string;
  chapters: string[];
  keyTakeaways: string[];
  readerObjections: string[];
  verifiedFacts: string[];
  forbiddenClaims: string[];
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  author: string;
  productType: ProductType;
  salesChannel: SalesChannel;
  salesUrl: string;
  asinOrSku: string;
  priceAmount: number;
  priceCurrency: string;
  targetUnits30d: number;
  primaryMarket: string;
  expansionMarkets: string[];
  brandVoice: string;
  brandColors: {
    primary: string;
    accent: string;
    background: string;
    text: string;
  };
  targetAudience: {
    segments: string[];
    painPoints: string[];
    desires: string[];
    geoFocus: string[];
  };
  bookKnowledge: BookKnowledge;
  status: "active" | "paused" | "archived";
  createdAt: string;
  updatedAt: string;
}

export interface AutonomySettings {
  id: string;
  productId: string;
  maxDailyAdBudgetInr: number;
  maxMonthlyAdBudgetInr: number;
  maxDailyIgPosts: number;
  autoResearch: boolean;
  autoGenerateContent: boolean;
  autoGenerateCreatives: boolean;
  autoPrepareCampaigns: boolean;
  autoScheduleApprovedPosts: boolean;
  autoPublishApprovedPosts: boolean;
  autoGenerateReports: boolean;
  autoApplyLowRiskOptimizations: boolean;
  requireApprovalForAdLaunch: boolean;
  requireApprovalForBudgetIncrease: boolean;
  requireApprovalForContentPublish: boolean;
  activeMarkets: string[];
  updatedAt: string;
}

export type WorkflowStepStatus = "pending" | "running" | "waiting_approval" | "completed" | "failed" | "skipped";

export interface WorkflowStepState {
  step: number;
  name: string;
  agent: string;
  status: WorkflowStepStatus;
  summary: string;
  updatedAt: string;
}

export interface WorkflowRun {
  id: string;
  productId: string;
  triggerType: "manual" | "scheduled" | "event";
  currentStep: number;
  status: "running" | "waiting_approval" | "completed" | "failed";
  stepsState: WorkflowStepState[];
  summary: string;
  startedAt: string;
  completedAt: string | null;
}

export interface ResearchReport {
  id: string;
  productId: string;
  runId: string | null;
  reportDate: string;
  trends: Array<{ topic: string; signal: string; relevanceScore: number; angle: string }>;
  painPoints: Array<{ segment: string; pain: string; urgency: string; hookIdea: string }>;
  competitorInsights: Array<{ archetype: string; positioning: string; gapOpportunity: string }>;
  keywordsHashtags: { keywords: string[]; hashtags: string[] };
  opportunities: Array<{ title: string; channel: string; priority: "high" | "medium" | "low"; rationale: string }>;
  sources: Array<{ name: string; url: string; fetchedAt: string; live: boolean }>;
  modelUsed: string;
  createdAt: string;
}

export interface MarketingStrategy {
  id: string;
  productId: string;
  runId: string | null;
  positioning: string;
  messagingPillars: Array<{ pillar: string; angle: string; proofPoint: string }>;
  funnelPlan: {
    awareness: string;
    consideration: string;
    conversion: string;
    amazonConversionNote: string;
  };
  weeklyCalendarTheme: string;
  kpiTargets: {
    units30d: number;
    dailyPaceTarget: number;
    targetCtrPct: number;
    maxCpcInr: number;
  };
  createdAt: string;
}

export type ContentFormat = "instagram_post" | "instagram_carousel" | "instagram_reel" | "story_sequence";
export type ApprovalStatus = "draft" | "pending_approval" | "approved" | "rejected" | "revision_requested";
export type PublishStatus = "not_scheduled" | "scheduled" | "publishing" | "published" | "failed";

export interface ContentItem {
  id: string;
  productId: string;
  runId: string | null;
  format: ContentFormat;
  variantGroup: string;
  variantLabel: string;
  title: string;
  hook: string;
  caption: string;
  cta: string;
  hashtags: string[];
  slides: Array<{ slideNumber: number; headline: string; body: string; visualCue: string }>;
  reelScript: {
    hook0to3s: string;
    bodyBeats: string[];
    ctaClosing: string;
    onScreenText: string[];
    audioMood: string;
    durationSec: number;
  } | null;
  canvaDesignId: string | null;
  canvaEditUrl: string | null;
  approvalStatus: ApprovalStatus;
  publishStatus: PublishStatus;
  scheduledFor: string | null;
  publishedAt: string | null;
  igMediaId: string | null;
  igPermalink: string | null;
  publishError: string | null;
  metrics: {
    impressions?: number;
    reach?: number;
    likes?: number;
    comments?: number;
    saves?: number;
    shares?: number;
    syncedAt?: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreativeAsset {
  id: string;
  productId: string;
  contentItemId: string | null;
  assetType: "ad_image" | "carousel_slide" | "reel_cover" | "video_storyboard" | "video_clip";
  aspectRatio: "1:1" | "4:5" | "9:16";
  variantLabel: string;
  promptUsed: string;
  provider: string;
  storageKey: string;
  publicUrl: string;
  mimeType: string;
  width: number;
  height: number;
  storyboard: Array<{ scene: number; timeRange: string; visual: string; voiceover: string; overlayText: string }> | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AdCampaign {
  id: string;
  productId: string;
  runId: string | null;
  metaCampaignId: string | null;
  name: string;
  objective: string;
  status: "DRAFT" | "PENDING_APPROVAL" | "PAUSED" | "ACTIVE" | "REJECTED" | "ARCHIVED";
  dailyBudgetInr: number;
  lifetimeBudgetInr: number | null;
  startDate: string;
  endDate: string | null;
  targeting: {
    countries: string[];
    ageMin: number;
    ageMax: number;
    interests: string[];
    languages: string[];
  };
  placements: string[];
  adSets: Array<{
    name: string;
    optimizationGoal: string;
    billingEvent: string;
    dailyBudgetInr: number;
    audienceLabel: string;
  }>;
  ads: Array<{
    variant: string;
    headline: string;
    primaryText: string;
    description: string;
    ctaType: string;
    destinationUrl: string;
    creativeAssetId?: string;
  }>;
  insights: {
    impressions: number;
    reach: number;
    clicks: number;
    linkClicks: number;
    ctr: number;
    cpcInr: number;
    cpmInr: number;
    spendInr: number;
    frequency: number;
    conversionsReported: number;
    source: "meta_live" | "none";
    lastSyncedAt: string | null;
  };
  approvalStatus: "pending" | "approved" | "rejected";
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalRequest {
  id: string;
  productId: string;
  entityType: "content_item" | "ad_campaign" | "budget_change" | "optimization_action";
  entityId: string;
  title: string;
  description: string;
  riskLevel: "low" | "medium" | "high_spend";
  financialImpactInr: number;
  payload: Record<string, unknown>;
  status: "pending" | "approved" | "rejected" | "executed";
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface SalesRecord {
  id: string;
  productId: string;
  importBatchId: string;
  saleDate: string;
  marketplace: string;
  orderType: string;
  unitsSold: number;
  unitsRefunded: number;
  kenpPagesRead: number;
  royaltyAmount: number;
  currency: string;
  royaltyInrEquiv: number;
  attributionTag: string | null;
  createdAt: string;
}

export interface OptimizationRecommendation {
  id: string;
  productId: string;
  runId: string | null;
  category: "creative" | "caption" | "audience" | "budget" | "schedule" | "funnel";
  priority: "high" | "medium" | "low";
  title: string;
  diagnosis: string;
  recommendedAction: string;
  expectedImpact: string;
  requiresApproval: boolean;
  autoExecutable: boolean;
  status: "open" | "approved" | "applied" | "dismissed";
  actionPayload: Record<string, unknown>;
  createdAt: string;
}

export interface BusinessReport {
  id: string;
  productId: string;
  periodType: "daily" | "weekly" | "monthly";
  periodStart: string;
  periodEnd: string;
  summaryMarkdown: string;
  metrics: Record<string, unknown>;
  createdAt: string;
}

export interface AgentLog {
  id: string;
  productId: string | null;
  agentName: string;
  level: "info" | "warn" | "error" | "success";
  message: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}
