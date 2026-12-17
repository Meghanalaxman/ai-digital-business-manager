import { newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import {
  getAutonomySettings,
  getProductById,
  listContentItems,
  listMarketingStrategies,
  listResearchReports,
  listSalesRecords,
  logAgentEvent,
} from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";
import { runContentCreationAgent } from "@/lib/agents/content-agent";
import { runCreativeAndVideoAgent } from "@/lib/agents/creative-agent";
import {
  publishDueInstagramPosts,
  scheduleApprovedPosts,
  syncInstagramInsights,
} from "@/lib/agents/instagram-agent";
import {
  runMetaAdsPreparationAgent,
  syncMetaCampaignsInsights,
} from "@/lib/agents/meta-ads-agent";
import { runOptimizationAgent } from "@/lib/agents/optimization-agent";
import { runResearchAgent } from "@/lib/agents/research-agent";
import {
  generateBusinessReport,
} from "@/lib/agents/sales-analytics-agent";
import { runStrategyAgent } from "@/lib/agents/strategy-agent";
import { sendNotification } from "@/lib/integrations/notifications";
import type { WorkflowRun, WorkflowStepState } from "@/lib/types";

const STEP_DEFINITIONS: Array<{ step: number; name: string; agent: string }> = [
  { step: 1, name: "Research market and audience", agent: "ResearchAgent" },
  { step: 2, name: "Develop marketing strategy", agent: "StrategyAgent" },
  { step: 3, name: "Generate weekly content calendar", agent: "ContentCreationAgent" },
  { step: 4, name: "Create IG posts, carousels, reels & ad creatives", agent: "CreativeAndVideoAgent" },
  { step: 5, name: "Present content in dashboard for review", agent: "ApprovalGate" },
  { step: 6, name: "Publish approved content via official IG API", agent: "InstagramPublishingAgent" },
  { step: 7, name: "Prepare Meta advertising campaigns (PAUSED)", agent: "MetaAdsAgent" },
  { step: 8, name: "Request approval before spending or launching ads", agent: "SpendApprovalGate" },
  { step: 9, name: "Monitor campaign & IG performance", agent: "MetaAdsAgent" },
  { step: 10, name: "Track available Amazon KDP sales reports", agent: "SalesAnalyticsAgent" },
  { step: 11, name: "Analyze results & generate optimizations", agent: "OptimizationAgent" },
  { step: 12, name: "Schedule next autonomous cycle", agent: "WorkflowScheduler" },
];

export async function runAutonomousWorkflow(params: {
  productId: string;
  triggerType: "manual" | "scheduled" | "event";
}): Promise<WorkflowRun> {
  await ensureSeeded();
  const db = await getDb();
  const product = await getProductById(params.productId);
  if (!product) {
    throw new Error(`Product ${params.productId} not found.`);
  }
  const settings = await getAutonomySettings(product.id);
  if (!settings) {
    throw new Error(`Autonomy settings for ${product.id} not found.`);
  }

  const runId = newId("run");
  const startedAt = new Date().toISOString();
  const steps: WorkflowStepState[] = STEP_DEFINITIONS.map((d) => ({
    ...d,
    status: "pending",
    summary: "Queued",
    updatedAt: startedAt,
  }));

  const saveStep = async (
    stepNum: number,
    status: WorkflowStepState["status"],
    summary: string,
    runStatus: WorkflowRun["status"] = "running"
  ) => {
    const idx = steps.findIndex((s) => s.step === stepNum);
    if (idx !== -1) {
      steps[idx] = {
        ...steps[idx],
        status,
        summary,
        updatedAt: new Date().toISOString(),
      };
    }
    await db.execute(
      `UPDATE workflow_runs SET current_step = ?, status = ?, steps_state_json = ? WHERE id = ?`,
      [stepNum, runStatus, JSON.stringify(steps), runId]
    );
  };

  await db.execute(
    `INSERT INTO workflow_runs (id, product_id, trigger_type, current_step, status, steps_state_json, summary, started_at)
     VALUES (?, ?, ?, 1, 'running', ?, '', ?)`,
    [runId, product.id, params.triggerType, JSON.stringify(steps), startedAt]
  );

  await logAgentEvent({
    productId: product.id,
    agentName: "WorkflowOrchestrator",
    level: "info",
    message: `Started 12-step autonomous workflow (${params.triggerType} trigger) for "${product.title}".`,
    details: { runId },
  });

  try {
    // STEP 1: Research
    await saveStep(1, "running", "Researching AI agency trends, pain points & competitors...");
    let research = (await listResearchReports(product.id, 1))[0];
    if (settings.autoResearch || !research) {
      research = await runResearchAgent({ product, runId });
      await saveStep(1, "completed", `Generated research report with ${research.opportunities.length} opportunities.`);
    } else {
      await saveStep(1, "skipped", "Auto-research disabled; reused latest report.");
    }

    // STEP 2: Marketing Strategy
    await saveStep(2, "running", "Developing positioning & 30-day conversion funnel...");
    let strategy = (await listMarketingStrategies(product.id, 1))[0];
    strategy = await runStrategyAgent({ product, research, runId });
    await saveStep(2, "completed", `Theme: ${strategy.weeklyCalendarTheme}`);

    // STEP 3 & 4: Content Calendar + Creatives
    await saveStep(3, "running", "Generating weekly Instagram calendar & A/B variations...");
    let createdContent = await listContentItems(product.id, 5);
    if (settings.autoGenerateContent) {
      createdContent = await runContentCreationAgent({
        product,
        research,
        strategy,
        settings,
        runId,
      });
      await saveStep(3, "completed", `Generated ${createdContent.length} weekly content items.`);
    } else {
      await saveStep(3, "skipped", "Auto-content generation disabled.");
    }

    await saveStep(4, "running", "Generating 1:1, 4:5, 9:16 creatives & video storyboard...");
    const creatives = settings.autoGenerateCreatives
      ? await runCreativeAndVideoAgent({ product, contentItems: createdContent })
      : [];
    await saveStep(
      4,
      settings.autoGenerateCreatives ? "completed" : "skipped",
      settings.autoGenerateCreatives
        ? `Stored ${creatives.length} creative & storyboard assets.`
        : "Auto-creative generation disabled."
    );

    // STEP 5: Present content for review
    const pendingContentCount = createdContent.filter((c) => c.approvalStatus === "pending_approval").length;
    await saveStep(
      5,
      pendingContentCount > 0 ? "waiting_approval" : "completed",
      pendingContentCount > 0
        ? `${pendingContentCount} content draft(s) queued in Approvals for human review.`
        : "Content auto-approved by policy."
    );

    // STEP 6: Schedule & publish already-approved content
    await saveStep(6, "running", "Scheduling & publishing approved Instagram content...");
    const scheduled = await scheduleApprovedPosts({ productId: product.id, settings });
    const pubResult = settings.autoPublishApprovedPosts
      ? await publishDueInstagramPosts({ productId: product.id, settings })
      : { published: 0, failed: 0, errors: [] };
    await saveStep(
      6,
      "completed",
      `Scheduled ${scheduled}; published ${pubResult.published} approved due post(s).`
    );

    // STEP 7 & 8: Prepare Meta Ads Campaign & Request Approval
    await saveStep(7, "running", "Preparing Meta Ads campaign structure in PAUSED state...");
    let campaignName = "Skipped";
    if (settings.autoPrepareCampaigns) {
      const campaign = await runMetaAdsPreparationAgent({
        product,
        strategy,
        creatives,
        settings,
        runId,
      });
      campaignName = campaign.name;
      await saveStep(7, "completed", `Prepared "${campaign.name}" (₹${campaign.dailyBudgetInr}/day) in PAUSED state.`);
    } else {
      await saveStep(7, "skipped", "Auto-campaign preparation disabled.");
    }

    await saveStep(
      8,
      "waiting_approval",
      `Spend guardrail active: "${campaignName}" awaits your explicit approval before launching or spending money.`
    );

    // STEP 9: Monitor IG & Meta Ads insights
    await saveStep(9, "running", "Syncing Meta Ads & Instagram Insights...");
    const syncedAds = await syncMetaCampaignsInsights(product.id);
    const igInsights = await syncInstagramInsights(product.id);
    await saveStep(
      9,
      "completed",
      `Synced ${syncedAds} Meta campaign(s); IG connected: ${igInsights.connected ? "yes" : "no"}.`
    );

    // STEP 10: Check Amazon KDP Sales records
    await saveStep(10, "running", "Checking imported Amazon KDP sales & royalties...");
    const salesRows = await listSalesRecords(product.id);
    const netUnits = salesRows.reduce((s, r) => s + Math.max(0, r.unitsSold - r.unitsRefunded), 0);
    await saveStep(
      10,
      "completed",
      salesRows.length > 0
        ? `Tracked ${netUnits} verified KDP net units across ${salesRows.length} imported rows.`
        : "No KDP CSV imported yet (awaiting report upload)."
    );

    // STEP 11: Optimize & Generate Daily Report
    await saveStep(11, "running", "Analyzing performance & generating recommendations...");
    const recs = await runOptimizationAgent({ product, settings, runId });
    if (settings.autoGenerateReports) {
      await generateBusinessReport({ product, periodType: "daily" });
    }
    await saveStep(11, "completed", `Generated ${recs.length} optimization recommendations & daily report.`);

    // STEP 12: Schedule repeat cycle
    const nextRun = new Date(Date.now() + 24 * 3600_000).toISOString();
    await db.execute(
      `UPDATE scheduled_jobs SET last_run_at = ?, next_run_at = ?, last_status = 'success', last_message = ?, updated_at = ?
       WHERE job_name = 'daily_autonomous_workflow'`,
      [startedAt, nextRun, `Completed run ${runId}`, new Date().toISOString()]
    );
    await saveStep(
      12,
      "completed",
      `Next autonomous cycle scheduled for ${nextRun.slice(0, 16).replace("T", " ")} UTC.`,
      "waiting_approval"
    );

    const summary = `Cycle complete: Research, Strategy, ${createdContent.length} Content Drafts, ${creatives.length} Creatives, and Meta Ad Campaign prepared. Waiting on your approval in the Approvals Queue before spending money or publishing pending drafts.`;
    await db.execute(
      `UPDATE workflow_runs SET status = 'waiting_approval', summary = ?, completed_at = ? WHERE id = ?`,
      [summary, new Date().toISOString(), runId]
    );

    await sendNotification({
      subject: `[BookPilot AI] Approvals Ready — ${product.title}`,
      markdownBody: summary,
    });

    return {
      id: runId,
      productId: product.id,
      triggerType: params.triggerType,
      currentStep: 12,
      status: "waiting_approval",
      stepsState: steps,
      summary,
      startedAt,
      completedAt: new Date().toISOString(),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Workflow error";
    await db.execute(
      `UPDATE workflow_runs SET status = 'failed', summary = ?, completed_at = ? WHERE id = ?`,
      [msg, new Date().toISOString(), runId]
    );
    await logAgentEvent({
      productId: product.id,
      agentName: "WorkflowOrchestrator",
      level: "error",
      message: `Autonomous workflow run ${runId} failed: ${msg}`,
    });
    throw err;
  }
}
