import cron from "node-cron";
import { getDb } from "@/lib/db";
import { getAutonomySettings, listProducts, logAgentEvent } from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";
import {
  publishDueInstagramPosts,
  scheduleApprovedPosts,
  syncInstagramInsights,
} from "@/lib/agents/instagram-agent";
import { syncMetaCampaignsInsights } from "@/lib/agents/meta-ads-agent";
import { generateBusinessReport } from "@/lib/agents/sales-analytics-agent";
import { runAutonomousWorkflow } from "@/lib/orchestrator/workflow-engine";

export async function runScheduledPublishTick(): Promise<void> {
  await ensureSeeded();
  const products = await listProducts();
  for (const product of products) {
    if (product.status !== "active") continue;
    const settings = await getAutonomySettings(product.id);
    if (!settings) continue;
    await scheduleApprovedPosts({ productId: product.id, settings });
    if (settings.autoPublishApprovedPosts) {
      await publishDueInstagramPosts({ productId: product.id, settings });
    }
  }
}

export async function runInsightsSyncTick(): Promise<void> {
  await ensureSeeded();
  const products = await listProducts();
  for (const product of products) {
    if (product.status !== "active") continue;
    await syncMetaCampaignsInsights(product.id);
    await syncInstagramInsights(product.id);
  }
}

export async function runDailyWorkflowTick(): Promise<void> {
  await ensureSeeded();
  const products = await listProducts();
  for (const product of products) {
    if (product.status !== "active") continue;
    await runAutonomousWorkflow({ productId: product.id, triggerType: "scheduled" });
  }
}

export async function runWeeklyReportTick(): Promise<void> {
  await ensureSeeded();
  const products = await listProducts();
  for (const product of products) {
    if (product.status !== "active") continue;
    await generateBusinessReport({ product, periodType: "weekly" });
  }
}

async function startWorkerDaemon(): Promise<void> {
  await ensureSeeded();
  const db = await getDb();
  await logAgentEvent({
    agentName: "AutonomousWorker",
    level: "info",
    message: "Background autonomous worker started (continuous cron & event loop active).",
  });

  // Every 15 minutes: publish any approved & due Instagram posts
  cron.schedule("*/15 * * * *", async () => {
    await runScheduledPublishTick();
    await db.execute(
      `UPDATE scheduled_jobs SET last_run_at = ?, last_status = 'success', updated_at = ? WHERE job_name = 'publish_due_instagram_posts'`,
      [new Date().toISOString(), new Date().toISOString()]
    );
  });

  // Every 4 hours: sync Meta Ads & IG Insights
  cron.schedule("0 */4 * * *", async () => {
    await runInsightsSyncTick();
    await db.execute(
      `UPDATE scheduled_jobs SET last_run_at = ?, last_status = 'success', updated_at = ? WHERE job_name = 'sync_meta_insights'`,
      [new Date().toISOString(), new Date().toISOString()]
    );
  });

  // Daily at 08:00 AM: execute full 12-step autonomous cycle
  cron.schedule("0 8 * * *", async () => {
    await runDailyWorkflowTick();
  });

  // Weekly on Monday at 09:00 AM: generate weekly executive report
  cron.schedule("0 9 * * 1", async () => {
    await runWeeklyReportTick();
  });

  console.log("[BookPilot AI Worker] Autonomous scheduler running.");
}

// Only start daemon loop if executed directly via `tsx src/worker/daemon.ts`
if (require.main === module) {
  startWorkerDaemon().catch((err) => {
    console.error("[BookPilot AI Worker] Fatal startup error:", err);
    process.exit(1);
  });
}
