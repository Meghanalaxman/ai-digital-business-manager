import { getDb } from "@/lib/db";
import {
  getAutonomySettings,
  getPrimaryProduct,
  listAdCampaigns,
  listAgentLogs,
  listApprovalRequests,
  listBusinessReports,
  listContentItems,
  listCreativeAssets,
  listMarketingStrategies,
  listOptimizations,
  listProducts,
  listResearchReports,
  listSalesRecords,
  listWorkflowRuns,
} from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";
import { computeSalesAndAdsAnalytics } from "@/lib/agents/sales-analytics-agent";
import { listConnectionsSafe } from "@/lib/integrations/credentials";
import { BookPilotApp } from "@/components/BookPilotApp";
import type { ScheduledJobRow, WorkspaceData } from "@/lib/workspace-types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeeded();
  const products = await listProducts();
  const activeProduct = (await getPrimaryProduct()) ?? products[0];
  const autonomySettings = await getAutonomySettings(activeProduct.id);
  const db = await getDb();

  const [
    workflowRuns,
    researchReports,
    marketingStrategies,
    contentItems,
    creativeAssets,
    adCampaigns,
    approvalRequests,
    salesRecords,
    optimizations,
    businessReports,
    agentLogs,
    analytics,
    connections,
    scheduledJobs,
  ] = await Promise.all([
    listWorkflowRuns(activeProduct.id, 10),
    listResearchReports(activeProduct.id, 10),
    listMarketingStrategies(activeProduct.id, 5),
    listContentItems(activeProduct.id, 60),
    listCreativeAssets(activeProduct.id, 60),
    listAdCampaigns(activeProduct.id),
    listApprovalRequests(activeProduct.id),
    listSalesRecords(activeProduct.id),
    listOptimizations(activeProduct.id),
    listBusinessReports(activeProduct.id),
    listAgentLogs(activeProduct.id, 80),
    computeSalesAndAdsAnalytics(activeProduct),
    listConnectionsSafe(),
    db.query<ScheduledJobRow>("SELECT * FROM scheduled_jobs ORDER BY job_name ASC"),
  ]);

  const initialData: WorkspaceData = {
    products,
    activeProduct,
    autonomySettings: autonomySettings!,
    workflowRuns,
    researchReports,
    marketingStrategies,
    contentItems,
    creativeAssets,
    adCampaigns,
    approvalRequests,
    salesRecords,
    optimizations,
    businessReports,
    agentLogs,
    analytics,
    connections,
    scheduledJobs,
  };

  return <BookPilotApp initialData={initialData} />;
}
