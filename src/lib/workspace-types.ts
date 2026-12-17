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
import type { AnalyticsSummary } from "@/lib/agents/sales-analytics-agent";

export interface SafeConnectionInfo {
  id: string;
  provider: string;
  status: "connected" | "disconnected" | "expired" | "error";
  accountName: string;
  accountId: string;
  scopes: string[];
  metadata: Record<string, unknown>;
  expiresAt: string | null;
  lastSyncedAt: string | null;
  updatedAt: string;
  envConfigured: boolean;
}

export interface ScheduledJobRow {
  id: string;
  job_name: string;
  cron_expression: string;
  enabled: number;
  last_run_at: string | null;
  next_run_at: string | null;
  last_status: string | null;
  last_message: string | null;
}

export interface WorkspaceData {
  products: Product[];
  activeProduct: Product;
  autonomySettings: AutonomySettings;
  workflowRuns: WorkflowRun[];
  researchReports: ResearchReport[];
  marketingStrategies: MarketingStrategy[];
  contentItems: ContentItem[];
  creativeAssets: CreativeAsset[];
  adCampaigns: AdCampaign[];
  approvalRequests: ApprovalRequest[];
  salesRecords: SalesRecord[];
  optimizations: OptimizationRecommendation[];
  businessReports: BusinessReport[];
  agentLogs: AgentLog[];
  analytics: AnalyticsSummary;
  connections: SafeConnectionInfo[];
  scheduledJobs: ScheduledJobRow[];
}
