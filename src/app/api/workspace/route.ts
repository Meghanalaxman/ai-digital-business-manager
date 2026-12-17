import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  getAutonomySettings,
  getPrimaryProduct,
  getProductById,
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

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const productIdParam = req.nextUrl.searchParams.get("productId");
    const products = await listProducts();
    const activeProduct = productIdParam
      ? (await getProductById(productIdParam)) ?? (await getPrimaryProduct())
      : await getPrimaryProduct();

    if (!activeProduct) {
      return NextResponse.json({ error: "No active product found" }, { status: 404 });
    }

    const db = await getDb();
    const [
      autonomySettings,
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
      getAutonomySettings(activeProduct.id),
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
      db.query<Record<string, unknown>>("SELECT * FROM scheduled_jobs ORDER BY job_name ASC"),
    ]);

    return NextResponse.json({
      products,
      activeProduct,
      autonomySettings,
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
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load workspace" },
      { status: 500 }
    );
  }
}
